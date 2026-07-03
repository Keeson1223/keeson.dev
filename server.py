from flask import Flask, send_from_directory
import os

app = Flask(
    __name__,
    static_folder='frontend',
    static_url_path=''          # 根路径托管，使 HTML 内相对路径 (style.css, JS/main.js) 可直接命中
)

# 注册后端 API 蓝图
from backend import api
app.register_blueprint(api)


@app.route('/')
def index():
    return send_from_directory('frontend', 'index.html')


if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
