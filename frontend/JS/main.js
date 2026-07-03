/* ============================================================
   main.js — 页面基础逻辑 + 动画系统
   ============================================================ */

/* ---------- 低端设备检测 ---------- */
(function detectPerformance() {
    var cores = navigator.hardwareConcurrency || 2;
    var memory = navigator.deviceMemory || 4;
    if (cores < 4 || memory < 4) {
        document.body.classList.add("low-performance");
    }
})();

/* ---------- 加载屏：短延时后淡出（无需等背景图） ---------- */
document.addEventListener("DOMContentLoaded", function() {
    setTimeout(function() {
        var loadingPage = document.querySelector(".loading-page");
        if (loadingPage) {
            loadingPage.classList.add("fade-out");
            setTimeout(function() {
                loadingPage.style.display = "none";
            }, 800);
        }
    }, 600);
});

/* ---------- 实时时钟（日期 + 时间分两行） ---------- */
function updateClock() {
    var now = new Date();
    var dateEl = document.getElementById("clock-date");
    var timeEl = document.getElementById("clock-time");
    if (dateEl) {
        dateEl.textContent = now.toLocaleDateString("zh-CN", {
            year: "numeric", month: "2-digit", day: "2-digit"
        }).replace(/\//g, "/");
    }
    if (timeEl) {
        timeEl.textContent = now.toLocaleTimeString("zh-CN", {
            hour: "2-digit", minute: "2-digit", second: "2-digit",
            hour12: false
        });
    }
}
updateClock();
setInterval(updateClock, 1000);

/* ---------- 导航栏滚动增强 ---------- */
window.addEventListener("scroll", function() {
    var header = document.querySelector(".web-head");
    if (window.pageYOffset > 30) {
        header.classList.add("scrolled");
    } else {
        header.classList.remove("scrolled");
    }
}, { passive: true });

/* ---------- 面板序列入场 (IntersectionObserver) ---------- */
document.addEventListener("DOMContentLoaded", function() {
    var panels = document.querySelectorAll(".boxall");

    if ("IntersectionObserver" in window && !document.body.classList.contains("low-performance")) {
        var observer = new IntersectionObserver(function(entries) {
            entries.forEach(function(entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add("visible");
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.05 });

        panels.forEach(function(panel) {
            observer.observe(panel);
        });
    } else {
        panels.forEach(function(panel) {
            panel.classList.add("visible");
        });
    }
});

/* ---------- 按钮水波纹 ---------- */
document.addEventListener("DOMContentLoaded", function() {
    document.addEventListener("click", function(e) {
        var button = e.target.closest(".form-actions button");
        if (!button) return;

        var ripple = document.createElement("span");
        ripple.className = "ripple";

        var diameter = Math.max(button.clientWidth, button.clientHeight);
        var radius = diameter / 2;
        var rect = button.getBoundingClientRect();

        ripple.style.width = ripple.style.height = diameter + "px";
        ripple.style.left = (e.clientX - rect.left - radius) + "px";
        ripple.style.top = (e.clientY - rect.top - radius) + "px";

        button.appendChild(ripple);
        setTimeout(function() { ripple.remove(); }, 600);
    });
});

/* ---------- 粒子背景系统 (Canvas 2D) — 青色主题 ---------- */
(function initParticles() {
    if (document.body.classList.contains("low-performance")) return;

    var canvas = document.getElementById("particle-canvas");
    if (!canvas) return;

    var ctx = canvas.getContext("2d");
    var particles = [];
    var PARTICLE_COUNT = 50;
    var CONNECT_DIST = 130;

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener("resize", resize);

    function Particle() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.vx = (Math.random() - 0.5) * 0.3;
        this.vy = (Math.random() - 0.5) * 0.3;
        this.radius = Math.random() * 1.5 + 0.5;
        this.alpha = Math.random() * 0.4 + 0.2;
    }

    Particle.prototype.update = function() {
        this.x += this.vx;
        this.y += this.vy;
        if (this.x < 0 || this.x > canvas.width) this.vx *= -1;
        if (this.y < 0 || this.y > canvas.height) this.vy *= -1;
    };

    Particle.prototype.draw = function() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(0, 212, 255, " + this.alpha + ")";
        ctx.fill();
    };

    for (var i = 0; i < PARTICLE_COUNT; i++) {
        particles.push(new Particle());
    }

    function drawConnections() {
        for (var i = 0; i < particles.length; i++) {
            for (var j = i + 1; j < particles.length; j++) {
                var dx = particles[i].x - particles[j].x;
                var dy = particles[i].y - particles[j].y;
                var dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < CONNECT_DIST) {
                    var opacity = (1 - dist / CONNECT_DIST) * 0.12;
                    ctx.beginPath();
                    ctx.moveTo(particles[i].x, particles[i].y);
                    ctx.lineTo(particles[j].x, particles[j].y);
                    ctx.strokeStyle = "rgba(0, 212, 255, " + opacity + ")";
                    ctx.lineWidth = 0.5;
                    ctx.stroke();
                }
            }
        }
    }

    var running = true;

    function animate() {
        if (!running) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (var i = 0; i < particles.length; i++) {
            particles[i].update();
            particles[i].draw();
        }
        drawConnections();
        requestAnimationFrame(animate);
    }

    document.addEventListener("visibilitychange", function() {
        if (document.hidden) {
            running = false;
        } else {
            running = true;
            animate();
        }
    });

    animate();
})();
