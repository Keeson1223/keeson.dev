# 农业数据分析可视化平台 — 系统设计文档

> 项目代号: interflow  
> 文档版本: v1.0  
> 日期: 2026-07-02  
> 课程: IN3375

---

## 1. 项目概述

### 1.1 项目目标

基于美国农业部 (USDA) 缅因州野生蓝莓 (Wild Blueberry) 30 年田间实测仿真数据，构建一个 **Web 端数据分析可视化平台**，实现：

1. 数据探索与统计分析
2. 多模型机器学习建模与评估
3. 蓝莓产量 (yield) 在线预测
4. 可视化大屏展示

### 1.2 数据来源

| 来源 | 说明 |
|------|------|
| Kaggle 竞赛 | Wild Blueberry Yield Regression (15290 条扩展数据) |
| Mendeley 科研数据集 | 论文配套原始仿真数据 (777 条) |
| 配套论文 | Agronomy 2021, 11, 1736 — 基于蜂类授粉仿真的蓝莓产量建模 |
| USDA PubAg | 美国农业部缅因州蓝莓田间实测记录 |

当前使用的数据集: `datasets/WildBlueberry.csv`，777 行 × 17 列（16 个特征 + 1 个目标变量）。

### 1.3 技术栈

| 层级 | 技术 | 版本 |
|------|------|------|
| 运行时 | Python (Conda env: interflow) | 3.10 |
| Web 框架 | Flask | 3.0.0 |
| 数据处理 | pandas / numpy | 2.1.4 / 1.26.2 |
| 机器学习 | scikit-learn | 1.3.2 |
| 科学计算 | scipy | 1.11.4 |
| 可视化 (后端) | matplotlib / seaborn | 3.8.2 / 0.13.0 |
| 模型持久化 | joblib | 1.3.2 |
| 前端 | HTML5 + CSS3 + JavaScript (原生) | — |
| 前端库 | jQuery | 4.0.0 |

---

## 2. 系统架构

### 2.1 整体架构图

```
┌─────────────────────────────────────────────────────────────────┐
│                        Browser (客户端)                          │
│  ┌──────────────────────────────┐  ┌──────────────────────────┐ │
│  │   index.html + style.css    │  │   JS/main.js + jQuery    │ │
│  │   可视化大屏 (8 个面板)      │  │   AJAX 请求 → /api/*    │ │
│  └──────────────┬───────────────┘  └────────────┬─────────────┘ │
└─────────────────┼───────────────────────────────┼───────────────┘
                  │ HTTP GET/POST                 │
                  ▼                               ▼
┌─────────────────────────────────────────────────────────────────┐
│                     Flask Application (server.py)                │
│                                                                  │
│  ┌────────────────┐    ┌──────────────────────────────────────┐  │
│  │  静态文件托管   │    │  Blueprint: /api  (backend/)        │  │
│  │  static_url='/'│    │                                      │  │
│  │                │    │  routes.py ─→ data_loader.py         │  │
│  │  frontend/     │    │            ─→ model.py               │  │
│  │  ├── *.html    │    │                                      │  │
│  │  ├── *.css     │    │  saved_models/                       │  │
│  │  ├── JS/       │    │  ├── random_forest.pkl               │  │
│  │  └── images/   │    │  ├── gradient_boosting.pkl           │  │
│  └────────────────┘    │  └── scaler.pkl                      │  │
│                        └──────────────────────────────────────┘  │
│                                     │                            │
│                                     ▼                            │
│                        ┌──────────────────────┐                  │
│                        │  datasets/            │                  │
│                        │  WildBlueberry.csv    │                  │
│                        └──────────────────────┘                  │
└──────────────────────────────────────────────────────────────────┘
```

### 2.2 分层职责

| 层 | 目录 | 职责 |
|----|------|------|
| 入口层 | `server.py` | Flask 应用初始化，静态文件托管，Blueprint 注册，启动配置 |
| 路由层 | `backend/routes.py` | 定义 REST API 端点，参数校验，JSON 响应封装 |
| 业务层 | `backend/model.py` | 模型训练、评估、预测、特征重要性计算 |
| 数据层 | `backend/data_loader.py` | CSV 加载、字段定义、特征/目标分离 |
| 持久层 | `backend/saved_models/` | 训练后模型的 `.pkl` 序列化存储 |
| 数据源 | `datasets/` | 原始 CSV 数据文件 |
| 展示层 | `frontend/` | HTML/CSS/JS 静态资源，可视化大屏 UI |

### 2.3 请求流程

```
用户操作 → 浏览器发送 HTTP 请求
         → Flask 路由匹配
           ├── GET / → send_from_directory('frontend', 'index.html')
           ├── GET /style.css, /JS/main.js → Flask static 自动托管
           └── /api/* → Blueprint 路由
                 → routes.py 处理函数
                   → data_loader.py 加载数据
                   → model.py 执行计算
                     → 返回 JSON 响应
```

---

## 3. 目录结构

```
project/
├── server.py                           # [入口] Flask 应用主文件
├── requirements.txt                    # Python 依赖清单 (pip freeze 格式)
│
├── backend/                            # [后端] ML 业务逻辑
│   ├── __init__.py                     # Blueprint 定义 (url_prefix=/api)
│   ├── data_loader.py                  # 数据加载与预处理
│   ├── model.py                        # 模型训练、预测、评估
│   ├── routes.py                       # REST API 路由定义
│   └── saved_models/                   # 训练产物 (gitignore)
│       ├── random_forest.pkl
│       ├── gradient_boosting.pkl
│       └── scaler.pkl
│
├── datasets/                           # [数据] 原始数据集
│   └── WildBlueberry.csv               # 777行 × 17列
│
├── frontend/                           # [前端] 静态资源
│   ├── index.html                      # 主页面 (可视化大屏骨架)
│   ├── style.css                       # 全局样式
│   ├── JS/
│   │   ├── main.js                     # 页面逻辑 (loading + 时钟)
│   │   └── jquery.min.js               # jQuery 4.0
│   ├── images/
│   │   ├── png_for_background.jpg      # 背景图 (9.3MB)
│   │   ├── header_img.jpg              # 头部图片 (7.8MB)
│   │   ├── loading_gif.gif             # 加载动画 (115KB)
│   │   └── agri-data-icon-style-2-flat.svg  # favicon
│   ├── package.json                    # npm 配置
│   └── node_modules/                   # npm 依赖 (gitignore)
│
├── templates/                          # [预留] Jinja2 模板 (暂未使用)
├── External Libraries/                 # [IDE] PyCharm 元数据 (gitignore)
└── .vscode/
    └── settings.json                   # VSCode/Conda 环境配置
```

---

## 4. 数据集规格

### 4.1 字段定义

共 17 个字段（`Row#` 为索引列，加载时自动丢弃），分为 4 类：

#### 植株特征 (1 列)

| 字段 | 类型 | 单位 | 说明 |
|------|------|------|------|
| `clonesize` | float64 | m² | 蓝莓克隆体平均面积 |

#### 蜂类密度特征 (4 列)

| 字段 | 类型 | 单位 | 说明 |
|------|------|------|------|
| `honeybee` | float64 | bees/m²/min | 蜜蜂密度 |
| `bumbles` | float64 | bees/m²/min | 熊蜂 (Bumblebee) 密度 |
| `andrena` | float64 | bees/m²/min | 地花蜂 (Andrena) 密度 |
| `osmia` | float64 | bees/m²/min | 壁蜂 (Osmia) 密度 |

#### 气象特征 (8 列)

| 字段 | 类型 | 单位 | 说明 |
|------|------|------|------|
| `MaxOfUpperTRange` | float64 | ℃ | 花期日气温上限带最高值 |
| `MinOfUpperTRange` | float64 | ℃ | 花期日气温上限带最低值 |
| `AverageOfUpperTRange` | float64 | ℃ | 花期日气温上限带均值 |
| `MaxOfLowerTRange` | float64 | ℃ | 花期日气温下限带最高值 |
| `MinOfLowerTRange` | float64 | ℃ | 花期日气温下限带最低值 |
| `AverageOfLowerTRange` | float64 | ℃ | 花期日气温下限带均值 |
| `RainingDays` | float64 | 天 | 花期降雨天数 |
| `AverageRainingDays` | float64 | — | 平均降雨天数 |

#### 产量相关特征 (3 列) + 目标变量 (1 列)

| 字段 | 类型 | 单位 | 说明 |
|------|------|------|------|
| `fruitset` | float64 | — | 坐果率 (花→果转化比例) |
| `fruitmass` | float64 | — | 果实质量 |
| `seeds` | float64 | — | 种子数 |
| **`yield`** | **float64** | — | **目标变量: 蓝莓产量 (1637.70 ~ 8969.40)** |

### 4.2 数据统计概览

| 指标 | 值 |
|------|------|
| 总行数 | 777 |
| 总列数 | 17 (16 特征 + 1 目标) |
| 缺失值 | 0 (无缺失) |
| 目标变量范围 | 1637.70 ~ 8969.40 |

---

## 5. 后端模块设计

### 5.1 data_loader.py — 数据加载模块

**职责**: 从 CSV 文件加载数据并分离特征与目标变量。

| 函数 | 签名 | 返回值 | 说明 |
|------|------|--------|------|
| `load_dataset` | `(filename='WildBlueberry.csv') → DataFrame` | pandas DataFrame | 加载 CSV，自动丢弃 `Row#` 索引列 |
| `get_features_and_target` | `(df=None) → (X, y)` | (DataFrame, Series) | 分离 16 个特征列和 `yield` 目标列 |

**常量**:
- `FEATURE_COLS`: 16 个特征列名列表
- `TARGET_COL`: `'yield'`
- `DATA_DIR`: 指向 `project/datasets/`

### 5.2 model.py — 模型训练模块

**职责**: 封装模型训练、评估、预测、特征重要性查询。

#### 可用模型

| 模型键名 | 算法 | 超参数 |
|----------|------|--------|
| `linear_regression` | LinearRegression | 默认 |
| `random_forest` | RandomForestRegressor | n_estimators=100, random_state=42 |
| `gradient_boosting` | GradientBoostingRegressor | n_estimators=100, random_state=42 |

#### 核心函数

| 函数 | 签名 | 说明 |
|------|------|------|
| `train_and_evaluate` | `(model_name, test_size=0.2) → dict` | 训练模型，返回 R²/RMSE/MAE/CV 指标，模型持久化至 `.pkl` |
| `predict` | `(features_dict, model_name) → float` | 加载已训练模型，对单条输入进行产量预测 |
| `get_feature_importance` | `(model_name) → dict \| None` | 获取树模型的特征重要性排序，线性模型返回 None |

#### 数据处理流水线

```
原始数据 → train_test_split (80/20)
         → StandardScaler (Z-score 标准化)
           → fit_transform(X_train)
           → transform(X_test)
         → 模型训练 → 测试集评估
         → 5-fold 交叉验证
         → joblib 序列化 → saved_models/
```

#### 已验证性能基线

| 模型 | R² | RMSE | MAE | CV R² (mean±std) |
|------|-----|------|-----|-------------------|
| Random Forest | 0.9878 | 154.25 | 116.47 | 0.9674 ± 0.0153 |
| Gradient Boosting | 0.9916 | 127.78 | 99.16 | 0.9773 ± 0.0109 |

### 5.3 routes.py — API 路由模块

**职责**: 定义 RESTful API 端点，处理请求参数，返回 JSON 响应。

#### API 端点清单

| 方法 | 路径 | 功能 | 请求体 | 响应 |
|------|------|------|--------|------|
| GET | `/api/health` | 健康检查 | — | `{"status": "ok"}` |
| GET | `/api/dataset/summary` | 数据集统计摘要 | — | rows, columns, dtypes, describe |
| GET | `/api/dataset/correlation` | 特征相关性矩阵 | — | columns[], data{} |
| GET | `/api/features` | 特征列表 + 中文说明 | — | [{name, description}] |
| GET | `/api/feature-importance` | 特征重要性排序 | `?model=random_forest` | {feature: importance} |
| POST | `/api/train` | 训练模型 | `{"model": "...", "test_size": 0.2}` | 评估指标 dict |
| POST | `/api/predict` | 产量预测 | `{"model": "...", "features": {...}}` | `{"prediction": float}` |

#### 请求/响应示例

**POST /api/train**
```json
// Request
{"model": "gradient_boosting", "test_size": 0.2}

// Response 200
{
  "model": "gradient_boosting",
  "r2": 0.9916,
  "rmse": 127.7771,
  "mae": 99.1599,
  "cv_r2_mean": 0.9773,
  "cv_r2_std": 0.0109,
  "train_size": 621,
  "test_size": 156
}
```

**POST /api/predict**
```json
// Request
{
  "model": "random_forest",
  "features": {
    "clonesize": 25, "honeybee": 0.5, "bumbles": 0.3,
    "andrena": 0.4, "osmia": 0.3,
    "MaxOfUpperTRange": 80, "MinOfUpperTRange": 50,
    "AverageOfUpperTRange": 68, "MaxOfLowerTRange": 58,
    "MinOfLowerTRange": 28, "AverageOfLowerTRange": 48,
    "RainingDays": 10, "AverageRainingDays": 0.2,
    "fruitset": 0.4, "fruitmass": 0.42, "seeds": 32
  }
}

// Response 200
{"prediction": 4236.73, "model": "random_forest"}
```

### 5.4 __init__.py — Blueprint 注册

```python
api = Blueprint('api', __name__, url_prefix='/api')
```

所有 `routes.py` 中的路由自动挂载到 `/api` 前缀下。

---

## 6. 前端设计

### 6.1 页面结构

```
┌──────────────────────────────────────────────────────────┐
│ header (fixed, glassmorphism)                            │
│   [首页]                                    [实时时钟]   │
├──────────────────────────────────────────────────────────┤
│ main (.web-main, 全屏背景图)                              │
│                                                          │
│   ┌──────────────────────────────────────────────────┐   │
│   │              农业数据分析可视化平台                 │   │
│   └──────────────────────────────────────────────────┘   │
│                                                          │
│   ┌──────────┐  ┌──────────┐  ┌──────────┐              │
│   │ Panel 1  │  │ Panel 3  │  │ Panel 5  │              │
│   │          │  │          │  │          │              │
│   ├──────────┤  ├──────────┤  ├──────────┤              │
│   │ Panel 2  │  │ Panel 4  │  │ Panel 6  │              │
│   │          │  │          │  │          │              │
│   └──────────┘  ├──────────┤  ├──────────┤              │
│                 │ Panel 7  │  │ Panel 8  │              │
│                 └──────────┘  └──────────┘              │
└──────────────────────────────────────────────────────────┘
```

- 3 列布局: 左 2 面板、中 3 面板、右 3 面板
- 所有面板使用毛玻璃 (glassmorphism) 效果: `backdrop-filter: blur(12px)`
- Loading 页: 全屏覆盖层，背景图加载完成后自动隐藏

### 6.2 当前实现状态

| 组件 | 状态 | 说明 |
|------|------|------|
| Loading 动画 | 已实现 | 监听背景图 onload 事件后隐藏 |
| 实时时钟 | 已实现 | `setInterval` 1s 刷新，zh-CN 格式 |
| 导航栏 | 骨架完成 | 仅"首页"文字，无路由 |
| 8 个数据面板 | 骨架完成 | 空 div，尚未接入图表库和 API 数据 |
| 图表渲染 | **待开发** | 需引入 ECharts/Chart.js 等可视化库 |
| API 数据绑定 | **待开发** | 需通过 AJAX/fetch 调用 `/api/*` 端点 |

### 6.3 样式规范

| 属性 | 值 |
|------|------|
| 布局方式 | Flexbox |
| 导航栏高度 | 60px (fixed 定位) |
| 面板最小高度 | 200px |
| 面板间距 | 10px (gap) + 5px (margin) |
| 毛玻璃参数 | background: rgba(255,255,255,0.15), blur(12px), border: rgba(255,255,255,0.2) |

---

## 7. 入口与启动

### 7.1 server.py 配置

```python
app = Flask(__name__, static_folder='frontend', static_url_path='')
```

| 配置项 | 值 | 说明 |
|--------|------|------|
| `static_folder` | `'frontend'` | 静态文件根目录 |
| `static_url_path` | `''` (空字符串) | URL 路径直接映射到 frontend/，无 /static 前缀 |
| Blueprint 前缀 | `/api` | 所有后端 API 挂载于此 |
| 监听地址 | `0.0.0.0:5000` | 开发模式，允许局域网访问 |
| Debug 模式 | `True` | 热重载 + 详细错误页 |

### 7.2 启动流程

```bash
# 1. 激活 Conda 环境
conda activate interflow

# 2. 安装依赖 (首次)
pip install -r requirements.txt

# 3. 启动服务
python server.py

# 4. 访问
# http://localhost:5000
```

---

## 8. 环境与依赖

### 8.1 运行环境

| 项目 | 规格 |
|------|------|
| OS | Windows 11 Pro 10.0.22631 |
| Python 解释器 | `E:\Conda\envs\interflow\python.exe` (3.10.20) |
| 包管理 | Conda 环境 `interflow` + pip |
| IDE | VSCode + PyCharm (混用) |

### 8.2 核心依赖

| 包 | 版本 | 用途 |
|----|------|------|
| Flask | 3.0.0 | Web 框架 |
| pandas | 2.1.4 | 数据加载与处理 |
| numpy | 1.26.2 | 数值计算 |
| scikit-learn | 1.3.2 | 机器学习模型 |
| scipy | 1.11.4 | 科学计算 |
| matplotlib | 3.8.2 | 后端可视化 |
| seaborn | 0.13.0 | 统计图表 |
| joblib | 1.3.2 | 模型序列化 |
| Jinja2 | 3.1.2 | 模板引擎 (Flask 依赖) |
| Werkzeug | 3.0.1 | WSGI 工具库 (Flask 依赖) |

---

## 9. 已知问题与待办

### 9.1 已知问题

| 优先级 | 问题 | 影响 | 建议 |
|--------|------|------|------|
| 中 | 图片资源过大 (背景 9.3MB + header 7.8MB) | 首次加载 >17MB | 压缩至 200KB 以内 |
| 中 | jQuery 重复引入 (npm + 手动拷贝) | 磁盘浪费，依赖不一致风险 | 删除 node_modules/，仅保留 JS/jquery.min.js |
| 低 | `templates/` 目录空置 | 无运行时影响 | 按需使用或删除 |
| 低 | `External Libraries/` 是 PyCharm 产物 | 不应纳入版本控制 | 加入 .gitignore |
| 低 | `node_modules/` 未 gitignore | 不应纳入版本控制 | 加入 .gitignore |

### 9.2 待开发功能

| 优先级 | 功能 | 说明 |
|--------|------|------|
| 高 | 前端图表渲染 | 引入 ECharts 或 Chart.js，将 8 个空面板对接 API 数据 |
| 高 | 预测表单 UI | 用户输入 16 个特征值，调用 POST /api/predict 展示预测结果 |
| 中 | 模型对比面板 | 同时展示 3 个模型的 R²/RMSE/MAE，支持切换 |
| 中 | 特征重要性柱状图 | 调用 /api/feature-importance 渲染 |
| 中 | 相关性热力图 | 调用 /api/dataset/correlation 渲染 |
| 低 | 数据表格浏览 | 分页展示原始数据集 |
| 低 | 模型超参数调节 | 前端支持自定义 n_estimators、test_size 等参数 |

### 9.3 8 个面板规划建议

| 面板 | 建议内容 | 对应 API |
|------|----------|----------|
| Panel 1 (左上) | 数据集概览卡片 (行数/列数/目标范围) | GET /api/dataset/summary |
| Panel 2 (左下) | 特征列表与说明 | GET /api/features |
| Panel 3 (中上) | 产量分布直方图 | GET /api/dataset/summary |
| Panel 4 (中中) | 特征重要性柱状图 | GET /api/feature-importance |
| Panel 5 (中下) | 特征相关性热力图 | GET /api/dataset/correlation |
| Panel 6 (右上) | 模型性能对比表 | POST /api/train |
| Panel 7 (右中) | 预测输入表单 | POST /api/predict |
| Panel 8 (右下) | 预测结果展示 | POST /api/predict |

---

## 10. 附录

### 10.1 参考文献

- Agronomy 2021, 11, 1736 — Wild Blueberry Yield Prediction Using a Combination of Eventually Boosted Regression Trees
- Mendeley Data: https://data.mendeley.com/datasets/p5hvjzsvn8/1
- Kaggle Competition: Wild Blueberry Yield Regression
- USDA PubAg: https://pubag.nal.usda.gov/catalog/7115912

### 10.2 术语表

| 术语 | 英文 | 说明 |
|------|------|------|
| 坐果率 | Fruit Set | 花朵成功发育为果实的比例 |
| 克隆体 | Clone | 蓝莓通过根状茎无性繁殖形成的基因一致个体群 |
| 标准化 | StandardScaler / Z-score | 将特征缩放至均值 0、标准差 1 |
| 交叉验证 | Cross-Validation (CV) | K 折数据划分，评估模型泛化能力 |
| 特征重要性 | Feature Importance | 树模型中各特征对预测贡献度的量化 |
| R² | Coefficient of Determination | 决定系数，1.0 为完美拟合 |
| RMSE | Root Mean Squared Error | 均方根误差，与目标变量同单位 |
| MAE | Mean Absolute Error | 平均绝对误差 |
| Blueprint | Flask Blueprint | Flask 的模块化路由注册机制 |
| 毛玻璃效果 | Glassmorphism | CSS backdrop-filter 实现的半透明模糊 UI 风格 |
