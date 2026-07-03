import os
import pandas as pd

DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'datasets')

FEATURE_COLS = [
    'clonesize', 'honeybee', 'bumbles', 'andrena', 'osmia',
    'MaxOfUpperTRange', 'MinOfUpperTRange', 'AverageOfUpperTRange',
    'MaxOfLowerTRange', 'MinOfLowerTRange', 'AverageOfLowerTRange',
    'RainingDays', 'AverageRainingDays',
    'fruitset', 'fruitmass', 'seeds',
]
TARGET_COL = 'yield'


def load_dataset(filename='WildBlueberry.csv'):
    path = os.path.join(DATA_DIR, filename)
    df = pd.read_csv(path)
    if 'Row#' in df.columns:
        df = df.drop(columns=['Row#'])
    return df


def get_features_and_target(df=None):
    if df is None:
        df = load_dataset()
    X = df[FEATURE_COLS]
    y = df[TARGET_COL]
    return X, y
