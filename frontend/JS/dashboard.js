/* ============================================================
   dashboard.js — 深色大屏 · 8 面板数据可视化
   面板: 热力图 | 数据集概览 | 数据集表格 | 农情数据
         产量分布 | 线性回归 | 产量预测 | 灾害天气
   ============================================================ */

/* ---------- 全局配色 ---------- */
var COLORS = ['#00d4ff', '#00e676', '#ffd700', '#ff5252', '#7c4dff', '#ff6e40'];
var TEXT_COLOR = 'rgba(255,255,255,0.85)';
var AXIS_COLOR = 'rgba(0, 212, 255, 0.1)';
var LABEL_COLOR = 'rgba(255,255,255,0.6)';

/* ---------- 工具函数 ---------- */
function initChart(panelId) {
    var dom = document.querySelector('#' + panelId + ' .chart-container');
    if (!dom) return null;
    return echarts.init(dom, null, { renderer: 'canvas' });
}

function apiFetch(url) {
    return fetch(url).then(function (r) { return r.json(); });
}

function apiPost(url, body) {
    return fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    }).then(function (r) { return r.json(); });
}

/* ---------- 骨架屏 ---------- */
function showSkeleton(panelId, type) {
    var panel = document.querySelector(panelId + ' .panel-body');
    if (!panel) return;
    var cls = type === 'card' ? 'skeleton-card' : type === 'table' ? 'skeleton-table' : 'skeleton-chart';
    var count = type === 'table' ? 5 : 1;
    var html = '';
    for (var i = 0; i < count; i++) {
        html += '<div class="skeleton ' + cls + '"></div>';
    }
    panel.innerHTML = html;
    var title = document.querySelector(panelId + ' .panel-title');
    if (title) title.classList.add('loading');
}

function hideSkeleton(panelId, isChart) {
    var title = document.querySelector(panelId + ' .panel-title');
    if (title) title.classList.remove('loading');
    if (isChart) {
        var body = document.querySelector(panelId + ' .panel-body');
        if (body) body.innerHTML = '<div class="chart-container"></div>';
    }
}

/* ---------- 数值滚动动画 ---------- */
function animateCounter(element, endValue, duration) {
    duration = duration || 1500;
    var isFloat = String(endValue).indexOf('.') !== -1;
    var startTime = null;

    function step(currentTime) {
        if (!startTime) startTime = currentTime;
        var progress = Math.min((currentTime - startTime) / duration, 1);
        var easedProgress = 1 - Math.pow(1 - progress, 4);
        var currentValue = easedProgress * endValue;

        if (isFloat) {
            element.textContent = currentValue.toFixed(2);
        } else {
            element.textContent = Math.floor(currentValue).toLocaleString();
        }

        if (progress < 1) {
            requestAnimationFrame(step);
        } else {
            element.textContent = isFloat ? endValue.toFixed(2) : endValue.toLocaleString();
        }
    }
    requestAnimationFrame(step);
}

/* ---------- 小型环形进度 ---------- */
var miniGaugeInstances = [];

function renderMiniGauge(container, value, max, color, label, isPercent) {
    var chart = echarts.init(container, null, { renderer: 'canvas' });
    var percent = value / max;
    chart.setOption({
        animation: true,
        animationDuration: 1200,
        animationEasing: 'cubicOut',
        series: [{
            type: 'gauge',
            startAngle: 90,
            endAngle: -270,
            radius: '90%',
            pointer: { show: false },
            progress: {
                show: true,
                overlap: false,
                roundCap: true,
                clip: false,
                width: 6,
                itemStyle: { color: color }
            },
            axisLine: { lineStyle: { width: 6, color: [[1, 'rgba(255,255,255,0.06)']] } },
            axisTick: { show: false },
            splitLine: { show: false },
            axisLabel: { show: false },
            detail: {
                fontSize: 13,
                fontWeight: 700,
                color: color,
                offsetCenter: [0, 0],
                formatter: function () {
                    if (isPercent) return (value * 100).toFixed(0) + '%';
                    return value.toFixed(2);
                }
            },
            data: [{ value: percent * 100 }]
        }]
    });
    return chart;
}


/* ============================================================
   Panel 1: 数据集热力图 (相关性矩阵)
   ============================================================ */
function renderHeatmap(corrData) {
    hideSkeleton('#panel-heatmap', true);
    var chart = initChart('panel-heatmap');
    if (!chart) return;

    var cols = corrData.columns;
    var heatData = [];
    for (var i = 0; i < cols.length; i++) {
        for (var j = 0; j < cols.length; j++) {
            var v = corrData.data[cols[i]][cols[j]];
            heatData.push([j, i, v]);
        }
    }

    chart.setOption({
        tooltip: {
            formatter: function (p) {
                return cols[p.value[0]] + ' × ' + cols[p.value[1]] + ': ' + p.value[2].toFixed(4);
            }
        },
        animation: true,
        animationDuration: 600,
        xAxis: {
            type: 'category', data: cols,
            axisLabel: { color: LABEL_COLOR, rotate: 45, fontSize: 7 },
            axisLine: { lineStyle: { color: AXIS_COLOR } }
        },
        yAxis: {
            type: 'category', data: cols,
            axisLabel: { color: LABEL_COLOR, fontSize: 7 },
            axisLine: { lineStyle: { color: AXIS_COLOR } }
        },
        visualMap: {
            min: -1, max: 1, calculable: true,
            orient: 'vertical', right: 0, top: 'center',
            itemHeight: 100,
            textStyle: { color: LABEL_COLOR, fontSize: 9 },
            inRange: { color: ['#304ffe', '#0d1b2a', '#ff6f00'] }
        },
        series: [{
            type: 'heatmap', data: heatData,
            emphasis: { itemStyle: { borderColor: '#00d4ff', borderWidth: 1 } }
        }],
        grid: { left: 80, right: 55, top: 8, bottom: 70 }
    });
}


/* ============================================================
   Panel 2: 数据集概览 — 大数字 + 3 环形进度
   ============================================================ */
function renderDatasetOverview(summaryData, trainMetrics) {
    hideSkeleton('#panel-dataset');
    var wrap = document.querySelector('#panel-dataset .overview-cards');

    wrap.innerHTML =
        '<div class="overview-hero">'
        + '  <div><span class="hero-value" id="hero-rows">0</span><span class="hero-unit">条</span></div>'
        + '  <div class="hero-label">数据集</div>'
        + '</div>'
        + '<div class="overview-gauges">'
        + '  <div class="mini-gauge-wrap"><div class="mini-gauge" id="gauge-train"></div><div class="mini-gauge-label">训练集</div></div>'
        + '  <div class="mini-gauge-wrap"><div class="mini-gauge" id="gauge-mse"></div><div class="mini-gauge-label">MSE</div></div>'
        + '  <div class="mini-gauge-wrap"><div class="mini-gauge" id="gauge-r2"></div><div class="mini-gauge-label">R² score</div></div>'
        + '</div>';

    animateCounter(document.getElementById('hero-rows'), summaryData.rows, 1800);

    var mse = trainMetrics.rmse ? (trainMetrics.rmse * trainMetrics.rmse) : 0;
    var r2 = trainMetrics.r2 || 0;

    miniGaugeInstances.push(
        renderMiniGauge(document.getElementById('gauge-train'), 0.80, 1, '#00d4ff', '训练集', true),
        renderMiniGauge(document.getElementById('gauge-mse'), mse, 200, '#ffd700', 'MSE', false),
        renderMiniGauge(document.getElementById('gauge-r2'), r2, 1, '#00e676', 'R²', false)
    );
}


/* ============================================================
   Panel 3: 数据集表格
   ============================================================ */
function renderDataTable(sampleData) {
    hideSkeleton('#panel-table');
    var wrap = document.querySelector('#panel-table .data-table-wrap');
    var cols = sampleData.columns;
    var rows = sampleData.data;

    var html = '<table class="data-table"><thead><tr>';
    html += '<th>id</th>';
    for (var c = 0; c < cols.length; c++) {
        html += '<th>' + cols[c] + '</th>';
    }
    html += '</tr></thead><tbody>';

    for (var i = 0; i < rows.length; i++) {
        html += '<tr><td>' + i + '</td>';
        for (var j = 0; j < rows[i].length; j++) {
            html += '<td>' + rows[i][j] + '</td>';
        }
        html += '</tr>';
    }
    html += '</tbody></table>';
    wrap.innerHTML = html;
}


/* ============================================================
   Panel 4: 农情数据 — 分组柱状图 + 温度折线
   ============================================================ */
function renderAgriData(agriData) {
    hideSkeleton('#panel-agri', true);
    var chart = initChart('panel-agri');
    if (!chart) return;

    var series = agriData.series;
    var barColors = ['#00d4ff', '#00e676', '#ffd700', '#ff5252'];
    var barNames = ['蜜蜂密度', '熊蜂密度', '雄蜂密度', '花粉蜂密度'];
    var barSeries = [];

    for (var i = 0; i < barNames.length; i++) {
        barSeries.push({
            name: barNames[i],
            type: 'bar',
            data: series[barNames[i]],
            itemStyle: { color: barColors[i] },
            barGap: '10%'
        });
    }

    barSeries.push({
        name: '平均气温',
        type: 'line',
        yAxisIndex: 1,
        data: series['平均气温'],
        smooth: true,
        symbol: 'circle',
        symbolSize: 5,
        lineStyle: { color: '#ff6e40', width: 2 },
        itemStyle: { color: '#ff6e40' }
    });

    chart.setOption({
        tooltip: { trigger: 'axis' },
        animation: true,
        animationDuration: 800,
        animationEasing: 'cubicOut',
        legend: {
            data: barNames.concat(['平均气温']),
            textStyle: { color: LABEL_COLOR, fontSize: 9 },
            top: 0,
            itemWidth: 12,
            itemHeight: 8
        },
        xAxis: {
            type: 'category',
            data: agriData.labels,
            axisLabel: { color: LABEL_COLOR, fontSize: 9 },
            axisLine: { lineStyle: { color: AXIS_COLOR } }
        },
        yAxis: [
            {
                type: 'value',
                name: '密度',
                nameTextStyle: { color: LABEL_COLOR, fontSize: 9 },
                axisLabel: { color: LABEL_COLOR, fontSize: 9 },
                splitLine: { lineStyle: { color: AXIS_COLOR } }
            },
            {
                type: 'value',
                name: '℉',
                nameTextStyle: { color: LABEL_COLOR, fontSize: 9 },
                axisLabel: { color: LABEL_COLOR, fontSize: 9 },
                splitLine: { show: false }
            }
        ],
        series: barSeries,
        grid: { left: 40, right: 40, top: 30, bottom: 20 }
    });
}


/* ============================================================
   Panel 5: 产量分布直方图
   ============================================================ */
function renderYieldDist(yieldData) {
    hideSkeleton('#panel-yield', true);
    var chart = initChart('panel-yield');
    if (!chart) return;

    var min = Math.floor(Math.min.apply(null, yieldData) / 500) * 500;
    var max = Math.ceil(Math.max.apply(null, yieldData) / 500) * 500;
    var binSize = 500;
    var bins = [];
    var counts = [];
    for (var edge = min; edge < max; edge += binSize) {
        bins.push(edge + '~' + (edge + binSize));
        var count = 0;
        for (var j = 0; j < yieldData.length; j++) {
            if (yieldData[j] >= edge && yieldData[j] < edge + binSize) count++;
        }
        counts.push(count);
    }

    chart.setOption({
        tooltip: { trigger: 'axis' },
        animation: true,
        animationDuration: 800,
        animationDelay: function (idx) { return idx * 50; },
        xAxis: {
            type: 'category', data: bins,
            axisLabel: { color: LABEL_COLOR, rotate: 30, fontSize: 8 },
            axisLine: { lineStyle: { color: AXIS_COLOR } }
        },
        yAxis: {
            type: 'value', name: '样本数',
            nameTextStyle: { color: LABEL_COLOR, fontSize: 9 },
            axisLabel: { color: LABEL_COLOR, fontSize: 9 },
            splitLine: { lineStyle: { color: AXIS_COLOR } }
        },
        series: [{
            type: 'bar', data: counts,
            itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                    { offset: 0, color: '#00d4ff' },
                    { offset: 1, color: '#0066aa' }
                ]),
                borderRadius: [3, 3, 0, 0]
            },
            barWidth: '60%'
        }],
        grid: { left: 35, right: 10, top: 25, bottom: 45 }
    });
}


/* ============================================================
   Panel 6: 线性回归散点图 + 回归线
   ============================================================ */
function renderRegression(regData) {
    hideSkeleton('#panel-regression', true);
    var chart = initChart('panel-regression');
    if (!chart) return;

    var actual = regData.actual;
    var predicted = regData.predicted;

    var scatterData = [];
    for (var i = 0; i < actual.length; i++) {
        scatterData.push([actual[i], predicted[i]]);
    }

    var allVals = actual.concat(predicted);
    var minVal = Math.min.apply(null, allVals);
    var maxVal = Math.max.apply(null, allVals);

    chart.setOption({
        tooltip: {
            formatter: function (p) {
                if (p.seriesType === 'scatter') {
                    return '实际: ' + p.value[0] + '<br/>预测: ' + p.value[1];
                }
                return '';
            }
        },
        animation: true,
        animationDuration: 1000,
        xAxis: {
            type: 'value', name: '实际产量',
            nameTextStyle: { color: LABEL_COLOR, fontSize: 9 },
            axisLabel: { color: LABEL_COLOR, fontSize: 9,
                formatter: function (v) { return (v / 1000).toFixed(0) + 'k'; }
            },
            splitLine: { lineStyle: { color: AXIS_COLOR } }
        },
        yAxis: {
            type: 'value', name: '预测产量',
            nameTextStyle: { color: LABEL_COLOR, fontSize: 9 },
            axisLabel: { color: LABEL_COLOR, fontSize: 9,
                formatter: function (v) { return (v / 1000).toFixed(0) + 'k'; }
            },
            splitLine: { lineStyle: { color: AXIS_COLOR } }
        },
        series: [
            {
                type: 'scatter',
                data: scatterData,
                symbolSize: 5,
                itemStyle: { color: '#00d4ff', opacity: 0.7 }
            },
            {
                type: 'line',
                data: [[minVal, minVal], [maxVal, maxVal]],
                lineStyle: { color: '#ffd700', width: 2, type: 'dashed' },
                symbol: 'none',
                tooltip: { show: false }
            }
        ],
        grid: { left: 45, right: 15, top: 15, bottom: 35 }
    });
}


/* ============================================================
   Panel 7: 产量预测 — 实际 vs 预测折线
   ============================================================ */
function renderPrediction(predData) {
    hideSkeleton('#panel-predict', true);
    var chart = initChart('panel-predict');
    if (!chart) return;

    var labels = [];
    for (var i = 0; i < predData.actual.length; i++) {
        labels.push(i + 1);
    }

    chart.setOption({
        tooltip: { trigger: 'axis' },
        animation: true,
        animationDuration: 1000,
        legend: {
            data: ['实际产量', '预测产量'],
            textStyle: { color: LABEL_COLOR, fontSize: 10 },
            top: 0
        },
        xAxis: {
            type: 'category', data: labels,
            axisLabel: { color: LABEL_COLOR, fontSize: 9 },
            axisLine: { lineStyle: { color: AXIS_COLOR } }
        },
        yAxis: {
            type: 'value',
            axisLabel: { color: LABEL_COLOR, fontSize: 9,
                formatter: function (v) { return (v / 1000).toFixed(0) + 'k'; }
            },
            splitLine: { lineStyle: { color: AXIS_COLOR } }
        },
        series: [
            {
                name: '实际产量',
                type: 'line',
                data: predData.actual,
                smooth: true,
                symbol: 'none',
                lineStyle: { color: '#ff5252', width: 2 },
                itemStyle: { color: '#ff5252' }
            },
            {
                name: '预测产量',
                type: 'line',
                data: predData.predicted,
                smooth: true,
                symbol: 'none',
                lineStyle: { color: '#00e676', width: 2 },
                itemStyle: { color: '#00e676' }
            }
        ],
        grid: { left: 45, right: 15, top: 28, bottom: 20 }
    });
}


/* ============================================================
   Panel 8: 灾害天气 — 圆环 + 统计
   ============================================================ */
function renderWeather(weatherData) {
    hideSkeleton('#panel-weather');
    var wrap = document.querySelector('#panel-weather .weather-wrap');

    wrap.innerHTML =
        '<div class="weather-gauge" id="weather-gauge-dom"></div>'
        + '<div class="weather-stats" id="weather-stats"></div>';

    var gaugeDom = document.getElementById('weather-gauge-dom');
    var gauge = echarts.init(gaugeDom, null, { renderer: 'canvas' });

    var pieData = [];
    var cats = weatherData.categories;
    for (var i = 0; i < cats.length; i++) {
        pieData.push({
            value: cats[i].value,
            name: cats[i].name,
            itemStyle: { color: cats[i].color }
        });
    }

    gauge.setOption({
        animation: true,
        animationDuration: 1200,
        series: [{
            type: 'pie',
            radius: ['60%', '80%'],
            avoidLabelOverlap: false,
            label: {
                show: true,
                position: 'center',
                formatter: weatherData.total.toString(),
                fontSize: 28,
                fontWeight: 700,
                color: '#00e676'
            },
            labelLine: { show: false },
            data: pieData,
            emphasis: {
                label: { show: true, fontSize: 28, fontWeight: 700 }
            }
        }]
    });

    var statsHtml = '';
    for (var j = 0; j < cats.length; j++) {
        statsHtml += '<div class="weather-stat">'
            + '<span class="weather-dot" style="background:' + cats[j].color + '"></span>'
            + '<span class="weather-stat-name">' + cats[j].name + '</span>'
            + '<span class="weather-stat-value" style="color:' + cats[j].color + '">'
            + cats[j].value + cats[j].unit
            + '</span></div>';
    }
    document.getElementById('weather-stats').innerHTML = statsHtml;
}


/* ============================================================
   初始化
   ============================================================ */
function initDashboard() {
    showSkeleton('#panel-heatmap', 'chart');
    showSkeleton('#panel-dataset', 'card');
    showSkeleton('#panel-table', 'table');
    showSkeleton('#panel-agri', 'chart');
    showSkeleton('#panel-yield', 'chart');
    showSkeleton('#panel-regression', 'chart');
    showSkeleton('#panel-predict', 'chart');
    showSkeleton('#panel-weather', 'card');

    Promise.all([
        apiFetch('/api/dataset/summary'),
        apiFetch('/api/dataset/correlation'),
        apiFetch('/api/dataset/sample'),
        apiFetch('/api/dataset/distribution'),
        apiFetch('/api/agricultural/summary'),
        apiFetch('/api/regression/data'),
        apiFetch('/api/prediction/comparison'),
        apiFetch('/api/weather/stats'),
        apiPost('/api/train', { model: 'random_forest' })
    ]).then(function (results) {
        var summary = results[0];
        var corr = results[1];
        var sample = results[2];
        var dist = results[3];
        var agri = results[4];
        var regression = results[5];
        var prediction = results[6];
        var weather = results[7];
        var trainMetrics = results[8];

        renderHeatmap(corr);
        renderDatasetOverview(summary, trainMetrics);
        renderDataTable(sample);
        renderAgriData(agri);
        renderYieldDist(dist['yield']);
        renderRegression(regression);
        renderPrediction(prediction);
        renderWeather(weather);
    });
}


/* ---------- ECharts 自适应 ---------- */
window.addEventListener('resize', function () {
    var charts = document.querySelectorAll('.chart-container');
    for (var i = 0; i < charts.length; i++) {
        var instance = echarts.getInstanceByDom(charts[i]);
        if (instance) instance.resize();
    }
    for (var j = 0; j < miniGaugeInstances.length; j++) {
        if (miniGaugeInstances[j]) miniGaugeInstances[j].resize();
    }
    var weatherG = document.getElementById('weather-gauge-dom');
    if (weatherG) {
        var gi = echarts.getInstanceByDom(weatherG);
        if (gi) gi.resize();
    }
});

window.addEventListener('load', initDashboard);
