import os
import joblib
import numpy as np
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_squared_error, r2_score, mean_absolute_error

from backend.data_loader import load_dataset, get_features_and_target, FEATURE_COLS

MODEL_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'backend', 'saved_models')
os.makedirs(MODEL_DIR, exist_ok=True)


MODELS = {
    'linear_regression': LinearRegression,
    'random_forest': lambda: RandomForestRegressor(n_estimators=100, random_state=42),
    'gradient_boosting': lambda: GradientBoostingRegressor(n_estimators=100, random_state=42),
}


def train_and_evaluate(model_name='random_forest', test_size=0.2):
    """训练模型并返回评估指标。"""
    X, y = get_features_and_target()

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=test_size, random_state=42
    )

    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)

    constructor = MODELS.get(model_name)
    if constructor is None:
        raise ValueError(f"Unknown model: {model_name}. Available: {list(MODELS.keys())}")

    model = constructor() if callable(constructor) and not isinstance(constructor, type) else constructor()

    model.fit(X_train_scaled, y_train)
    y_pred = model.predict(X_test_scaled)

    cv_scores = cross_val_score(model, scaler.transform(X), y, cv=5, scoring='r2')

    metrics = {
        'model': model_name,
        'r2': round(r2_score(y_test, y_pred), 4),
        'rmse': round(float(np.sqrt(mean_squared_error(y_test, y_pred))), 4),
        'mae': round(float(mean_absolute_error(y_test, y_pred)), 4),
        'cv_r2_mean': round(float(cv_scores.mean()), 4),
        'cv_r2_std': round(float(cv_scores.std()), 4),
        'train_size': len(X_train),
        'test_size': len(X_test),
    }

    joblib.dump(model, os.path.join(MODEL_DIR, f'{model_name}.pkl'))
    joblib.dump(scaler, os.path.join(MODEL_DIR, 'scaler.pkl'))

    return metrics


def predict(features_dict, model_name='random_forest'):
    """用训练好的模型进行单条预测。"""
    model_path = os.path.join(MODEL_DIR, f'{model_name}.pkl')
    scaler_path = os.path.join(MODEL_DIR, 'scaler.pkl')

    if not os.path.exists(model_path):
        train_and_evaluate(model_name)

    model = joblib.load(model_path)
    scaler = joblib.load(scaler_path)

    values = [float(features_dict.get(col, 0)) for col in FEATURE_COLS]
    X = scaler.transform([values])
    prediction = model.predict(X)[0]
    return round(float(prediction), 2)


def get_feature_importance(model_name='random_forest'):
    """获取特征重要性（仅树模型支持）。"""
    model_path = os.path.join(MODEL_DIR, f'{model_name}.pkl')
    if not os.path.exists(model_path):
        train_and_evaluate(model_name)

    model = joblib.load(model_path)

    if not hasattr(model, 'feature_importances_'):
        return None

    importances = model.feature_importances_
    return dict(zip(FEATURE_COLS, [round(float(v), 4) for v in importances]))


def get_scatter_data(model_name='linear_regression', test_size=0.2):
    """训练线性回归模型，返回实际值 vs 预测值散点数据。"""
    X, y = get_features_and_target()
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=test_size, random_state=42
    )
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)

    constructor = MODELS.get(model_name)
    model = constructor() if callable(constructor) and not isinstance(constructor, type) else constructor()
    model.fit(X_train_scaled, y_train)
    y_pred = model.predict(X_test_scaled)

    joblib.dump(model, os.path.join(MODEL_DIR, f'{model_name}.pkl'))
    joblib.dump(scaler, os.path.join(MODEL_DIR, 'scaler.pkl'))

    return {
        'actual': [round(float(v), 2) for v in y_test],
        'predicted': [round(float(v), 2) for v in y_pred],
        'r2': round(r2_score(y_test, y_pred), 4),
        'mse': round(float(mean_squared_error(y_test, y_pred)), 4),
        'rmse': round(float(np.sqrt(mean_squared_error(y_test, y_pred))), 4),
    }


def get_prediction_comparison(model_name='random_forest', n_points=60):
    """训练模型并返回按实际值排序的对比数据（用于折线图）。"""
    X, y = get_features_and_target()
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)

    constructor = MODELS.get(model_name)
    model = constructor() if callable(constructor) and not isinstance(constructor, type) else constructor()
    model.fit(X_train_scaled, y_train)
    y_pred = model.predict(X_test_scaled)

    indices = np.argsort(y_test.values)
    actual_sorted = y_test.values[indices]
    pred_sorted = y_pred[indices]

    step = max(1, len(actual_sorted) // n_points)
    return {
        'actual': [round(float(v), 2) for v in actual_sorted[::step]],
        'predicted': [round(float(v), 2) for v in pred_sorted[::step]],
    }
