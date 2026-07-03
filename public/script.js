// STARFIELD
const canvas = document.getElementById('starfield');
if (canvas) {
    const ctx = canvas.getContext('2d');
    let W, H;

    function resize() {
        W = canvas.width = window.innerWidth;
        H = canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    class Star {
        constructor() { this.reset(true) }
        reset(init) {
            this.x = Math.random() * W;
            this.y = Math.random() * H;
            this.z = Math.random() * 1500 + 1;
            this.size = Math.random() * 1.5 + 0.3;
            this.speed = (Math.random() * 0.5 + 0.1) * (this.z / 500);
            this.opacity = Math.random() * 0.6 + 0.4;
            const colors = ['#ffffff', '#00f0ff', '#ff00de', '#ffd700', '#8b00ff'];
            this.color = colors[Math.floor(Math.random() * colors.length)];
            if (init) {
                this.oz = this.z;
                this.ox = this.x;
                this.oy = this.y;
            }
        }

        update() {
            this.z -= this.speed;
            if (this.z <= 0) this.reset(false);
            this.ox = this.x;
            this.oy = this.y;
            this.oz = this.z;
            const k = 1280 / this.z;
            this.sx = (this.x - W / 2) * k + W / 2;
            this.sy = (this.y - H / 2) * k + H / 2;
        }

        draw() {
            const k = 1280 / this.z;
            const size = this.size * (k / 10);
            const alpha = Math.min(1, this.opacity * (2000 / this.z));
            if (size < 0.3) return;
            ctx.beginPath();
            ctx.arc(this.sx, this.sy, size, 0, Math.PI * 2);
            ctx.fillStyle = this.color;
            ctx.globalAlpha = alpha;
            ctx.fill();

            if (this.oz) {
                const ok = 1280 / this.oz;
                const ox = (this.ox - W / 2) * ok + W / 2;
                const oy = (this.oy - H / 2) * ok + H / 2;
                ctx.beginPath();
                ctx.moveTo(ox, oy);
                ctx.lineTo(this.sx, this.sy);
                ctx.strokeStyle = this.color;
                ctx.globalAlpha = alpha * 0.1;
                ctx.lineWidth = 0.5;
                ctx.stroke();
            }
        }
    }

    const stars = [];
    for (let i = 0; i < 400; i++) stars.push(new Star());

    function drawNebula() {
        const grd = ctx.createRadialGradient(W * 0.2, H * 0.3, 0, W * 0.2, H * 0.3, W * 0.6);
        grd.addColorStop(0, 'rgba(139,0,255,0.03)');
        grd.addColorStop(0.5, 'rgba(0,240,255,0.02)');
        grd.addColorStop(1, 'transparent');
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, W, H);

        const grd2 = ctx.createRadialGradient(W * 0.8, H * 0.7, 0, W * 0.8, H * 0.7, W * 0.5);
        grd2.addColorStop(0, 'rgba(255,0,222,0.02)');
        grd2.addColorStop(1, 'transparent');
        ctx.fillStyle = grd2;
        ctx.fillRect(0, 0, W, H);
    }

    function animate() {
        ctx.fillStyle = 'rgba(5,5,16,0.15)';
        ctx.fillRect(0, 0, W, H);
        for (const s of stars) { s.update(); s.draw() }
        drawNebula();
        requestAnimationFrame(animate);
    }
    animate();
}

// SCROLL FADE IN
const observer = new IntersectionObserver(
    entries => entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible') }),
    { threshold: 0.1 }
);
document.querySelectorAll('.fade-in').forEach(el => observer.observe(el));

// NAV SCROLL
window.addEventListener('scroll', () => {
    const nav = document.querySelector('nav');
    if (nav && window.scrollY > 50) nav.classList.add('scrolled');
    else if (nav) nav.classList.remove('scrolled');
});

// MOBILE NAV TOGGLE
document.addEventListener('click', e => {
    const toggle = e.target.closest('.nav-toggle');
    if (toggle) {
        document.querySelector('.nav-links').classList.toggle('open');
    }
});

// SMOOTH SCROLL
document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
        const target = document.querySelector(a.getAttribute('href'));
        if (target) {
            e.preventDefault();
            target.scrollIntoView({ behavior: 'smooth' });
        }
    });
});

// CONSOLE EASTER EGG
console.log('%c🌀 PORTAL BERITA // ALFI SYSTEM v3.0',
    'color:#00f0ff;font-size:22px;font-weight:bold;text-shadow:0 0 15px #00f0ff');
console.log('%cSelamat datang di Portal Berita. Sistem siap.', 'color:#ff00de;font-size:12px');
console.log('%c🔒 Admin panel: /admin/', 'color:#8b00ff;font-size:10px');
