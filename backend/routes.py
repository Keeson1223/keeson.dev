from flask import jsonify, request
import numpy as np
from backend import api
from backend.data_loader import load_dataset, FEATURE_COLS
from backend.model import (
    train_and_evaluate, predict, get_feature_importance,
    get_scatter_data, get_prediction_comparison,
)


@api.route('/health')
def health():
    return jsonify({'status': 'ok'})


@api.route('/dataset/summary')
def dataset_summary():
    """返回数据集统计摘要。"""
    df = load_dataset()
    summary = {
        'rows': len(df),
        'columns': list(df.columns),
        'dtypes': {col: str(dtype) for col, dtype in df.dtypes.items()},
        'describe': df.describe().round(4).to_dict(),
    }
    return jsonify(summary)


@api.route('/dataset/correlation')
def dataset_correlation():
    """返回特征相关性矩阵。"""
    df = load_dataset()
    corr = df.corr(numeric_only=True).round(4)
    return jsonify({
        'columns': list(corr.columns),
        'data': corr.to_dict(),
    })


@api.route('/dataset/sample')
def dataset_sample():
    """返回数据集前 N 行原始数据。"""
    df = load_dataset()
    n = min(int(request.args.get('n', 10)), 50)
    cols = list(df.columns)
    rows = df.head(n).round(2).values.tolist()
    return jsonify({'columns': cols, 'data': rows})


@api.route('/dataset/distribution')
def dataset_distribution():
    """返回 yield 列原始数据，用于前端绘制直方图。"""
    df = load_dataset()
    return jsonify({'yield': df['yield'].tolist()})


@api.route('/regression/data')
def regression_data():
    """返回线性回归散点数据 (actual vs predicted)。"""
    data = get_scatter_data('linear_regression')
    return jsonify(data)


@api.route('/prediction/comparison')
def prediction_comparison():
    """返回随机森林模型的实际值 vs 预测值折线对比数据。"""
    model_name = request.args.get('model', 'random_forest')
    data = get_prediction_comparison(model_name)
    return jsonify(data)


@api.route('/agricultural/summary')
def agricultural_summary():
    """将数据集分 8 组，返回各组蜂类密度与温度均值。"""
    df = load_dataset()
    chunks = np.array_split(df, 8)

    labels = ['区域' + str(i + 1) for i in range(len(chunks))]
    temp_avg = []
    honeybee_avg = []
    bumbles_avg = []
    andrena_avg = []
    osmia_avg = []

    for chunk in chunks:
        temp_avg.append(round(float(chunk['AverageOfLowerTRange'].mean()), 2))
        honeybee_avg.append(round(float(chunk['honeybee'].mean()), 4))
        bumbles_avg.append(round(float(chunk['bumbles'].mean()), 4))
        andrena_avg.append(round(float(chunk['andrena'].mean()), 4))
        osmia_avg.append(round(float(chunk['osmia'].mean()), 4))

    return jsonify({
        'labels': labels,
        'series': {
            '平均气温': temp_avg,
            '蜜蜂密度': honeybee_avg,
            '熊蜂密度': bumbles_avg,
            '雄蜂密度': andrena_avg,
            '花粉蜂密度': osmia_avg,
        }
    })


@api.route('/weather/stats')
def weather_stats():
    """统计极端天气条件 (高温/暴雨/霜冻/干旱) 的样本数。"""
    df = load_dataset()
    high_temp = int((df['MaxOfUpperTRange'] > 85).sum())
    heavy_rain = int((df['RainingDays'] > 20).sum())
    frost = int((df['MinOfLowerTRange'] < 32).sum())
    drought = int((df['RainingDays'] < 5).sum())
    total = high_temp + heavy_rain + frost + drought

    return jsonify({
        'total': total,
        'categories': [
            {'name': '高温', 'value': high_temp, 'unit': '天', 'color': '#ff5252'},
            {'name': '暴雨', 'value': heavy_rain, 'unit': '天', 'color': '#00d4ff'},
            {'name': '霜冻', 'value': frost, 'unit': '天', 'color': '#7c4dff'},
            {'name': '干旱', 'value': drought, 'unit': '天', 'color': '#ffd700'},
        ]
    })


@api.route('/train', methods=['POST'])
def train():
    """训练指定模型并返回评估指标。"""
    data = request.get_json(silent=True) or {}
    model_name = data.get('model', 'random_forest')
    test_size = float(data.get('test_size', 0.2))
    metrics = train_and_evaluate(model_name, test_size)
    return jsonify(metrics)


@api.route('/predict', methods=['POST'])
def predict_yield():
    """单条预测蓝莓产量。"""
    data = request.get_json()
    if not data or 'features' not in data:
        return jsonify({'error': 'Missing "features" in request body'}), 400
    model_name = data.get('model', 'random_forest')
    result = predict(data['features'], model_name)
    return jsonify({'prediction': result, 'model': model_name})


@api.route('/feature-importance')
def feature_importance():
    """返回特征重要性排序。"""
    model_name = request.args.get('model', 'random_forest')
    importance = get_feature_importance(model_name)
    if importance is None:
        return jsonify({'error': f'{model_name} does not support feature importance'}), 400
    sorted_imp = dict(sorted(importance.items(), key=lambda x: x[1], reverse=True))
    return jsonify(sorted_imp)


@api.route('/features')
def list_features():
    """返回所有可用特征名及说明。"""
    descriptions = {
        'clonesize': '蓝莓克隆体平均面积 (m²)',
        'honeybee': '蜜蜂密度 (bees/m²/min)',
        'bumbles': '熊蜂密度 (bees/m²/min)',
        'andrena': 'Andrena蜂密度 (bees/m²/min)',
        'osmia': 'Osmia蜂密度 (bees/m²/min)',
        'MaxOfUpperTRange': '花期上限温度最高值 (℃)',
        'MinOfUpperTRange': '花期上限温度最低值 (℃)',
        'AverageOfUpperTRange': '花期上限温度均值 (℃)',
        'MaxOfLowerTRange': '花期下限温度最高值 (℃)',
        'MinOfLowerTRange': '花期下限温度最低值 (℃)',
        'AverageOfLowerTRange': '花期下限温度均值 (℃)',
        'RainingDays': '花期降雨天数',
        'AverageRainingDays': '平均降雨天数',
        'fruitset': '坐果率',
        'fruitmass': '果实质量',
        'seeds': '种子数',
    }
    return jsonify([{'name': f, 'description': descriptions.get(f, '')} for f in FEATURE_COLS])
