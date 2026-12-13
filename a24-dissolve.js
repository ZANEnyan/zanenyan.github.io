// A24 production dissolve, from the supplied public front-end bundle.
const createA24Dissolve = (() => {
var R = {
        reach: .4,
        peek: .19,
        wander: .13,
        intro: 1.5,
        center: .13,
        centerX: .5,
        edge: .5,
        below: .4,
        life: .85,
        lifeSpeed: .15,
        lifeEdge: .15,
        idleFps: 60,
        cursor: 1,
        cursorReserve: .8,
        cursorBite: .5,
        cursorDrop: 90,
        cursorSpread: 2.6,
        cursorWobble: .22,
        cursorWake: .15,
        cursorGlide: .3,
        cursorTurn: .3,
        cursorSpeed: 900,
        cursorRise: .05,
        cursorRelax: 1.1,
        cursorBand: 120,
        cursorGuard: 110,
        cursorDrops: 28,
        cursorStep: .3,
        cursorStir: 1.3,
        cursorScatter: .35,
        cursorWobbleMax: .6,
        cursorThin: .9,
        cursorCoalesce: 6,
        surge: .55,
        agitate: 2.2,
        velocityRef: 2600,
        velocityEase: .13,
        finish: .85,
        themeAt: .45,
        bleedSafety: .85,
        scale: 230,
        warp: 1.25,
        detail: .16,
        minBlob: 45,
        smooth: 1,
        grid: 16,
        seed: 1,
        margin: 3,
        safety: .12,
        simplify: 0,
        noiseMean: .478,
        noiseSpread: .26
    },
    Oe = 1e9;
function z(e, t, n) {
    return e < t ? t : e > n ? n : e
}

function je(e) {
    return e - Math.floor(e)
}

function Me(e) {
    let t = e < 0 ? 0 : e > 1 ? 1 : e;
    return t * t * t * (t * (t * 6 - 15) + 10)
}

function B(e) {
    return Math.tanh((e - R.noiseMean) / R.noiseSpread)
}

function V(e) {
    let t = e || 1;

    function n(e, n) {
        let r = Math.sin(e * 127.1 + n * 311.7 + t * 74.7) * 43758.5453;
        return r - Math.floor(r)
    }

    function r(e, t) {
        let r = Math.floor(e),
            i = Math.floor(t),
            a = e - r,
            o = t - i,
            s = a * a * (3 - 2 * a),
            c = o * o * (3 - 2 * o),
            l = n(r, i),
            u = n(r + 1, i),
            d = n(r, i + 1),
            f = n(r + 1, i + 1);
        return l * (1 - s) * (1 - c) + u * s * (1 - c) + d * (1 - s) * c + f * s * c
    }

    function i(e, t) {
        let n = .8 * e + .6 * t,
            i = -.6 * e + .8 * t;
        return r(e, t) * .66 + r(n * 2.03, i * 2.03) * .34
    }
    return function(e, t, n, r) {
        let a = i(e, t),
            o = i(e + 5.2, t + 1.3),
            s = i(e + n * a, t + n * o);
        if (r <= 0) return s;
        let c = i(e * 4.1 + a, t * 4.1 + o);
        return s * (1 - r) + c * r
    }
}
var H = {
    key: ``,
    stride: 0,
    rows: 0,
    n0: null,
    n1: null,
    sampleA: null,
    sampleB: null
};

function Ne(e, t, n, r) {
    return [t, n, r, e.scale, e.warp, e.detail, e.seed].join(`|`)
}

function Pe(e, t, n, r, i, a) {
    let o = Ne(e, t, n, r),
        s = i + 1;
    return (H.key !== o || H.stride < s) && (H.key = o, H.stride = Math.max(s, H.stride), H.rows = 0, H.n0 = null, H.n1 = null, H.sampleA = V(e.seed), H.sampleB = V(e.seed + 137.13)), Fe(e, t, n, r, a + 1), H
}

function Fe(e, t, n, r, i) {
    let a = H.rows;
    if (i <= a) return;
    let o = H.stride,
        s = new Float32Array(i * o),
        c = new Float32Array(i * o);
    H.n0 && (s.set(H.n0.subarray(0, a * o)), c.set(H.n1.subarray(0, a * o)));
    let {
        sampleA: l,
        sampleB: u
    } = H;
    for (let d = a; d < i; d += 1) {
        let i = (r + d * t) / e.scale,
            a = d * o;
        for (let r = 0; r < o; r += 1) {
            let o = (n + r * t) / e.scale;
            s[a + r] = B(l(o, i, e.warp, e.detail)), c[a + r] = B(u(o, i, e.warp, e.detail))
        }
    }
    H.n0 = s, H.n1 = c, H.rows = i
}

function Le(e, t, n) {
    let {
        values: r,
        nx: i,
        ny: a,
        cell: o,
        x0: s,
        y0: c,
        edgeX: l,
        edgeY: u,
        linkA: d,
        linkB: f,
        linkN: p,
        seen: m,
        walked: h
    } = e, g = e.pass += 1, _ = [], v = (e, t) => r[t * (i + 1) + e], y = (e, n) => v(e, n) < t, b = i * (a + 1), x = (e, t) => t * i + e, S = (e, t) => b + t * (i + 1) + e;

    function C(e, n, r, i, a, o, s) {
        if (m[e] === g) return e;
        m[e] = g, p[e] = 0, _.push(e);
        let c = (t - i) / (s - i);
        return Number.isFinite(c) || (c = .5), c = c < 0 ? 0 : c > 1 ? 1 : c, l[e] = n + (a - n) * c, u[e] = r + (o - r) * c, e
    }

    function w(e, t) {
        p[e] === 0 ? d[e] = t : f[e] = t, p[e] += 1, p[t] === 0 ? d[t] = e : f[t] = e, p[t] += 1
    }
    for (let e = 0; e < a; e += 1)
        for (let n = 0; n < i; n += 1) {
            let r = y(n, e),
                i = y(n + 1, e),
                a = y(n + 1, e + 1),
                l = y(n, e + 1),
                u = (r ? 8 : 0) | (i ? 4 : 0) | (a ? 2 : 0) | !!l;
            if (u === 0 || u === 15) continue;
            let d = s + n * o,
                f = d + o,
                p = c + e * o,
                m = p + o,
                h = () => C(x(n, e), d, p, v(n, e), f, p, v(n + 1, e)),
                g = () => C(x(n, e + 1), d, m, v(n, e + 1), f, m, v(n + 1, e + 1)),
                _ = () => C(S(n, e), d, p, v(n, e), d, m, v(n, e + 1)),
                b = () => C(S(n + 1, e), f, p, v(n + 1, e), f, m, v(n + 1, e + 1));
            switch (u) {
                case 1:
                case 14:
                    w(_(), g());
                    break;
                case 2:
                case 13:
                    w(g(), b());
                    break;
                case 3:
                case 12:
                    w(_(), b());
                    break;
                case 4:
                case 11:
                    w(h(), b());
                    break;
                case 6:
                case 9:
                    w(h(), g());
                    break;
                case 7:
                case 8:
                    w(h(), _());
                    break;
                case 5:
                case 10: {
                    let r = (v(n, e) + v(n + 1, e) + v(n, e + 1) + v(n + 1, e + 1)) / 4;
                    u === 5 == r < t ? (w(h(), _()), w(g(), b())) : (w(h(), b()), w(_(), g()));
                    break
                }
            }
        }
    let T = n.minBlob * n.minBlob * .25,
        E = [];
    for (let e = 0; e < _.length; e += 1) {
        let t = _[e];
        if (h[t] === g) continue;
        let n = [],
            r = t,
            i = -1;
        for (; r !== -1 && h[r] !== g;) {
            h[r] = g, n.push([l[r], u[r]]);
            let e = -1;
            p[r] > 0 && d[r] !== i && h[d[r]] !== g ? e = d[r] : p[r] > 1 && f[r] !== i && h[f[r]] !== g && (e = f[r]), i = r, r = e
        }
        n.length < 3 || Math.abs(Re(n)) < T || E.push(n)
    }
    return E
}

function Re(e) {
    let t = 0;
    for (let n = 0; n < e.length; n += 1) {
        let r = e[n],
            i = e[(n + 1) % e.length];
        t += r[0] * i[1] - i[0] * r[1]
    }
    return t / 2
}

function ze(e, t, n) {
    let {
        x0: r,
        y0: i,
        nx: a,
        ny: o,
        cell: s
    } = t, c = r + a * s, l = i + o * s, u = `M${U(r)} ${U(Math.min(0,i))}L${U(c)} ${U(Math.min(0,i))}L${U(c)} ${U(l)}L${U(r)} ${U(l)}Z`;
    return e.forEach(e => {
        let t = Be(e, R.simplify);
        t.length < 3 || (u += n.smooth > 0 ? He(t, n.smooth) : Ve(t))
    }), u
}

function Be(e, t) {
    if (e.length < 4) return e;
    let n = [e[0]];
    for (let r = 1; r < e.length - 1; r += 1) {
        let i = n[n.length - 1],
            a = e[r],
            o = e[r + 1],
            s = o[0] - i[0],
            c = o[1] - i[1],
            l = Math.hypot(s, c);
        l < 1e-6 || Math.abs(s * (i[1] - a[1]) - (i[0] - a[0]) * c) / l >= t && n.push(a)
    }
    return n.push(e[e.length - 1]), n
}

function Ve(e) {
    let t = ``;
    return e.forEach((e, n) => {
        t += `${n===0?`M`:`L`}${U(e[0])} ${U(e[1])}`
    }), `${t}Z`
}

function He(e, t) {
    let n = e.length;
    if (n < 3) return Ve(e);
    let r = (e, t) => [(e[0] + t[0]) / 2, (e[1] + t[1]) / 2],
        i = r(e[n - 1], e[0]),
        a = `M${U(i[0])} ${U(i[1])}`;
    for (let o = 0; o < n; o += 1) {
        let s = e[o],
            c = r(s, e[(o + 1) % n]);
        if (t >= 1) {
            a += `Q${U(s[0])} ${U(s[1])} ${U(c[0])} ${U(c[1])}`;
            continue
        }
        let l = r(o === 0 ? i : r(e[o - 1], s), c),
            u = l[0] + (s[0] - l[0]) * t,
            d = l[1] + (s[1] - l[1]) * t;
        a += `Q${U(u)} ${U(d)} ${U(c[0])} ${U(c[1])}`
    }
    return `${a}Z`
}

function U(e) {
    return Math.round(e * 10) / 10
}

// Cached calibration is independent of labels, pointer and project. Never
// retain DOM or per-frame mutable arrays here. Pe already caches the noise.
let calibration;
return function createSurface(e,hero,flow) {
    const s={...R,cursorReserve:.35};
    let l=0,u=0,d=0,f=0,p=0,m=0,h=0,g=0,_=0,y=0,b=0,C=0;
    let E=[],ee=null,registerY=0, scrollStart=0, scrollEnd=0;
    function gridHeight(){return Math.round(l+_)}
    function D(){
        const bounds=e.getBoundingClientRect();
        E=Array.from(hero.querySelectorAll('button:not([hidden]),[data-dissolve-safe]'),control=>{
            const rect=control.getBoundingClientRect();
            return [rect.left-bounds.left,rect.top-bounds.top-registerY,
                rect.right-bounds.left,rect.bottom-bounds.top-registerY];
        });
    }
    function O(x,y){return E.some(([left,top,right,bottom])=>x>=left && x<=right && y>=top && y<=bottom)}
function te() {
    
    let t = e.getBoundingClientRect(),
        n = Math.round(t.width),
        r = gridHeight();
    if (!n || !r) return !1;
    let i = s.grid,
        a = R.margin,
        o = Math.ceil(n / i) + a * 2,
        c = Math.ceil(r / i) + a * 2,
        l = -a * i,
        f = -a * i,
        p = (o + 1) * (c + 1),
        m = new Float32Array(p),
        h = new Float32Array(p),
        g = new Float32Array(p),
        _ = new Float32Array(p),
        v = new Uint8Array(p),
        y = new Float32Array(p);
    _e = !1, D();
    let b = E.length > 0 && s.cursorGuard > 0,
        x = b ? new Float32Array(p).fill(1) : null;
    if (b) {
        let e = s.cursorGuard,
            t = o + 1;
        for (let n = 0; n < E.length; n += 1) {
            let r = E[n],
                a = Math.floor((r[0] - e - l) / i),
                s = Math.ceil((r[2] + e - l) / i),
                u = Math.floor((r[1] - e - f) / i),
                d = Math.ceil((r[3] + e - f) / i);
            a < 0 && (a = 0), u < 0 && (u = 0), s > o && (s = o), d > c && (d = c);
            for (let n = u; n <= d; n += 1) {
                let o = f + n * i,
                    c = o < r[1] ? r[1] - o : o > r[3] ? o - r[3] : 0,
                    u = n * t;
                for (let t = a; t <= s; t += 1) {
                    let n = l + t * i,
                        a = n < r[0] ? r[0] - n : n > r[2] ? n - r[2] : 0,
                        o = Me(z((a === 0 ? c : c === 0 ? a : Math.sqrt(a * a + c * c)) / e, 0, 1));
                    o < x[u + t] && (x[u + t] = o)
                }
            }
        }
    }
    let C = new Float32Array(c + 1),
        w = new Float32Array(o + 1),
        T = new Float32Array(o + 1),
        O = new Float32Array(o + 1),
        te = Pe(s, i, l, f, o, c);
    for (let e = 0; e <= c; e += 1) C[e] = f + e * i;
    for (let e = 0; e <= o; e += 1) {
        let t = l + e * i,
            r = n > 0 ? t / n - s.centerX : 0,
            a = Math.max(0, Math.cos(Math.PI * z(r, -.5, .5)));
        T[e] = u * (s.edge + (1 - s.edge) * a), w[e] = d * a * a, O[e] = R.lifeEdge + (1 - R.lifeEdge) * a;
        for (let t = 0; t <= c; t += 1) {
            let n = t * (o + 1) + e;
            if (e === 0 || e === o || t === 0 || t === c) {
                v[n] = 1, _[n] = -1e9;
                continue
            }
            if (t === c - 1) {
                v[n] = 1, _[n] = Oe;
                continue
            }
        }
    }
    for (let e = 0; e <= c; e += 1) {
        let t = e * te.stride,
            n = e * (o + 1);
        m.set(te.n0.subarray(t, t + o + 1), n), h.set(te.n1.subarray(t, t + o + 1), n)
    }
    let k = o * (c + 1) + (o + 1) * c;
    return ee = {
        n0: m,
        n1: h,
        values: g,
        frame: _,
        framed: v,
        yRow: C,
        dentRow: w,
        ripField: y,
        ampRow: T,
        lifeEnv: O,
        guard: x,
        nx: o,
        ny: c,
        cell: i,
        x0: l,
        y0: f,
        W: n,
        H: r,
        edgeX: new Float32Array(k),
        edgeY: new Float32Array(k),
        linkA: new Int32Array(k),
        linkB: new Int32Array(k),
        linkN: new Uint8Array(k),
        seen: new Int32Array(k),
        walked: new Int32Array(k),
        pass: 0
    }, !0
}
let k = Math.max(4, Math.round(R.cursorDrops)),
    A = new Float32Array(k),
    ne = new Float32Array(k),
    re = new Float32Array(k),
    j = new Float32Array(k),
    ie = new Float32Array(k),
    ae = new Float32Array(k),
    oe = new Float32Array(k).fill(-1e9),
    se = new Float32Array(k),
    ce = new Float32Array(k),
    le = new Float32Array(k),
    ue = new Float32Array(k),
    de = 0,
    fe = 0,
    pe = NaN,
    me = NaN,
    he = 0,
    M = 0,
    N = 0,
    ge = !1,
    _e = !1,
    P = !1,
    ve = 0,
    ye = 0;

function be(e, t) {
    if (!ee) return 0;
    let {
        ripField: n,
        nx: r,
        ny: i,
        cell: a,
        x0: o,
        y0: s
    } = ee, c = Math.round((e - o) / a), l = Math.round((t - s) / a);
    return c < 0 || c > r || l < 0 || l > i ? 0 : n[l * (r + 1) + c]
}

function F(e, t, n, r) {
    if (O(e, t)) return;
    let i = s.cursorDrop * R.cursorStep;
    if (pe === pe) {
        let n = e - pe,
            r = t - me;
        if (n * n + r * r < i * i) return
    }
    let a = Number.isFinite(Be) ? Be : l,
        o = 1 - z((t < a ? a - t : t - (a + g)) / s.cursorBand, 0, 1),
        c = be(e, t),
        u = z(Math.abs(c) / (g * s.cursorWake), 0, 1),
        d = o > u ? o : u;
    if (d <= 0) return;
    let f = -r,
        p = z((Math.abs(f) + Math.abs(n) * s.cursorGlide) / s.cursorSpeed, 0, 1),
        m = z(f / (s.cursorSpeed * s.cursorTurn), -1, 1),
        h = g * s.cursorBite * p * d * m;
    if (Math.abs(h) < 2) return;
    fe += 1;
    let _ = je(Math.sin(fe * 12.9898) * 43758.5453),
        v = je(Math.sin(fe * 78.233) * 24634.6345),
        y = je(Math.sin(fe * 39.425) * 15731.743),
        b = je(Math.sin(fe * 93.719) * 51204.117),
        x = je(Math.sin(fe * 21.317) * 32109.531),
        S = z(Math.abs(c) / (g * .5), 0, 1),
        C = Math.min(R.cursorWobbleMax, s.cursorWobble * (1 + S * R.cursorStir)),
        w = .35 + .3 * _,
        T = C * w,
        E = C * (1 - w),
        D = _ * Math.PI * 2,
        ee = y * Math.PI * 2,
        te = s.cursorDrop * (.75 + .5 * v),
        he = de;
    de = (de + 1) % k;
    let M = te * R.cursorScatter;
    A[he] = e + (b - .5) * M, ne[he] = t + (x - .5) * M, re[he] = h * (.7 + .3 * y), j[he] = te, ie[he] = te * s.cursorSpread, ae[he] = 1 + C, oe[he] = gsap.ticker.time, se[he] = T * Math.cos(D), ce[he] = T * Math.sin(D), le[he] = E * Math.cos(ee), ue[he] = E * Math.sin(ee), pe = e, me = t
}

function xe(t) {
    if (!h || !W || !ee || t.pointerType === `touch`) return;
    let n = e.getBoundingClientRect(),
        r = null;
    if (typeof t.getCoalescedEvents == `function`) {
        let e = t.getCoalescedEvents();
        e && e.length > 1 && (r = e.slice(-R.cursorCoalesce))
    }
    r ||= [t];
    for (let e = 0; e < r.length; e += 1) {
        let t = r[e],
            i = t.timeStamp / 1e3,
            a = t.clientX - n.left,
            o = t.clientY - n.top - registerY;
        ge && i - N > .12 && (ge = !1);
        let c = ge ? Math.min(.1, i - N) : 0,
            l = c > .001 ? (a - he) / c : 0,
            u = c > .001 ? (o - M) / c : 0;
        if (he = a, M = o, N = i, !ge) {
            ge = !0;
            continue
        }
        a < -s.cursorDrop || a > n.width + s.cursorDrop || F(a, o, l, u)
    }
}

function I(e) {
    let {
        ripField: t,
        guard: n,
        nx: r,
        ny: i,
        cell: a,
        x0: o,
        y0: c
    } = ee;
    if (!h) {
        if (!_e) return;
        t.fill(0), _e = !1;
        return
    }
    let l = s.cursorRelax,
        u = s.cursorRise,
        d = R.cursorThin,
        f = r + 1,
        p = !1,
        m = 0,
        g = 0,
        _ = 0,
        v = 0;
    t.fill(0);
    for (let s = 0; s < k; s += 1) {
        let h = e - oe[s];
        if (h < 0 || h >= l) continue;
        let y = h / l,
            b = 1 - (1 - y) * (1 - y),
            x = j[s] + (ie[s] - j[s]) * b;
        if (x <= 1) continue;
        let S = re[s] * (j[s] / x) ** +d * Me(1 - y) * (u > 0 ? Me(z(h / u, 0, 1)) : 1);
        if (Math.abs(S) < .5) continue;
        let C = n && S > 0 ? n : null,
            w = A[s],
            T = ne[s],
            E = se[s],
            D = ce[s],
            O = le[s],
            ee = ue[s],
            te = x * ae[s],
            k = Math.ceil((w - te - o) / a),
            de = Math.floor((w + te - o) / a),
            fe = Math.ceil((T - te - c) / a),
            pe = Math.floor((T + te - c) / a);
        if (k < 0 && (k = 0), fe < 0 && (fe = 0), de > r && (de = r), pe > i && (pe = i), !(de < k || pe < fe)) {
            p ? (k < m && (m = k), de > g && (g = de), fe < _ && (_ = fe), pe > v && (v = pe)) : (m = k, g = de, _ = fe, v = pe, p = !0);
            for (let e = fe; e <= pe; e += 1) {
                let n = c + e * a - T,
                    r = e * f;
                for (let e = k; e <= de; e += 1) {
                    let i = o + e * a - w,
                        s = i * i + n * n;
                    if (s < 1) {
                        t[r + e] += C ? S * C[r + e] : S;
                        continue
                    }
                    let c = Math.sqrt(s),
                        l = i / c,
                        u = n / c,
                        d = c / (x * (1 + (E * l + D * u) + (O * (l * l - u * u) + ee * (2 * l * u))));
                    if (d >= 1) continue;
                    let f = 1 - d * d,
                        p = S * f * f * f;
                    t[r + e] += C ? p * C[r + e] : p
                }
            }
        }
    }
    if (p)
        for (let e = _; e <= v; e += 1) {
            let n = e * f;
            for (let e = m; e <= g; e += 1) {
                let r = t[n + e];
                r > ve ? t[n + e] = ve : r < -ye && (t[n + e] = -ye)
            }
        }
    _e = p
}

function L(e, t) {
    let {
        n0: n,
        n1: r,
        values: i,
        frame: a,
        framed: o,
        yRow: c,
        dentRow: l,
        ripField: u,
        ampRow: d,
        lifeEnv: f,
        nx: p,
        ny: m
    } = ee, h = Math.cos(e), g = Math.sin(e), _ = s.life, v = s.below;
    for (let e = 0; e <= m; e += 1) {
        let s = e * (p + 1),
            m = c[e];
        for (let e = 0; e <= p; e += 1) {
            let c = s + e;
            if (o[c]) {
                i[c] = a[c];
                continue
            }
            let p = n[c],
                y = r[c],
                b = p + f[e] * _ * (p * h - p + y * g),
                x = b >= 0 ? b : b * v;
            i[c] = m + t * (l[e] + u[c] + d[e] * x)
        }
    }
}
let Ae = !1,
    B = null,
    V = 0,
    H = 0,
    Ne = 0,
    Fe = 0,
    Ie = 0,
    Re = 0,
    Be = 1 / 0,
    Ve = 1 / 0,
    He = 1 / 0,
    U = 0,
    Ue = e.closest(`[data-barba="container"]`);

function We() {
    if (!Ue) return !0;
    let e = getComputedStyle(Ue);
    return e.visibility !== `hidden` && Number.parseFloat(e.opacity || `1`) > .01
}
let W = !1;

function Ge(t) {
    if (!Ae || !ee) return;
    let n = Me(U),
        r = l - n * (l - (y + V * (b - y))) - Ne * n,
        i = H * s.life * n;
    if (h) {
        let e = l - n * (p + m + h);
        ve = Math.max(0, r - e), ye = Math.max(0, l + _ - (r + n * g))
    }
    if (!t && !P && !_e && Math.abs(r - Be) < .3 && Math.abs(i - Ve) < .004 && Math.abs(n - He) < .002) return;
    Be = r, Ve = i, He = n, I(gsap.ticker.time), L(H, n);
    let a = placedPath(r + C * n);
    a.indexOf(`NaN`) === -1 && (e.style.clipPath = `path(evenodd, "${a}")`)
}

function Ke(e) {
    let t = Math.min(.1, Math.max(0, e - Ie));
    Ie = e;
    let n = B.end - B.start,
        r = n ? (B.scroll() - B.start) / n : 0;
    if (V = z(s.finish < 1 ? r / s.finish : r, 0, 1), U >= 1 && (r < -.05 || r > 1.05)) {
        Je();
        return
    }
    let i = z((B ? B.getVelocity() : 0) / R.velocityRef, -1, 1);
    if (Fe += (i - Fe) * R.velocityEase, Ne = Fe * m, U < 1) {
        let e = s.intro;
        e <= 0 ? U = 1 : We() && (U = Math.min(1, U + t / e))
    }
    if (P = !1, h) {
        let t = s.cursorRelax;
        for (let n = 0; n < k; n += 1) {
            let r = e - oe[n];
            if (r >= 0 && r < t) {
                P = !0;
                break
            }
        }
    }
    let a = s.lifeSpeed * (1 + Math.abs(Fe) * s.agitate);
    H += t * a * Math.PI * 2;
    let o = Math.abs(Fe) > .004 || U < 1 || P || s.idleFps >= 60 ? 0 : 1 / s.idleFps;
    e - Re < o || (Re = e, Ge())
}


    // Translation only: keep the reference contour at its original scale, including
    // overhangs and detached islands. The console's lift is a separate layout value.
    function placedPath(threshold){
        const gridTop=ee.y0;
        ee.y0=gridTop+registerY;
        const path=ze(Le(ee,threshold,s),ee,s);
        ee.y0=gridTop;
        return path;
    }
    function meanRestingCrest(){
        let total=0;
        for(let phase=0;phase<8;phase++){
            L(phase*Math.PI/4,1);
            let top=Infinity;
            for(const loop of Le(ee,y+C,s)){
                for(const [x,py] of loop)if(x>=0 && x<=ee.W)top=Math.min(top,py);
            }
            total+=Number.isFinite(top)?top:l;
        }
        return total/8;
    }
    function measure(viewHeight,preflight=false){
        const compact=matchMedia('(max-width:991px)').matches;
        const mobile=matchMedia('(max-width:767px)').matches;
        s.scale=mobile?160:R.scale; s.grid=mobile?20:R.grid; s.idleFps=mobile?30:R.idleFps;
        l=Math.round(viewHeight*(compact?.66:1));
        u=s.wander*l; d=s.center*l; f=s.peek*l; m=s.surge*u;
        h=matchMedia('(hover:hover) and (pointer:fine)').matches?s.cursorReserve*u:0;
        p=Math.max(s.reach*l,f+u); C=u+d; g=C+u*s.below;
        y=l-f; b=l-p; _=Math.max(0,Math.ceil((g+m+h-f)*(1+R.safety)));
        const key=[viewHeight,e.clientWidth,s.grid,s.scale,l,h].join('/');
        if(!calibration || calibration.key!==key){
            Ae=te();
            if(!Ae)return;
            calibration={key,crest:meanRestingCrest()};
        }
        if(preflight)return;
        // Anchor the contour before the lid closes; the landing transform carries it with the console.
        const crestBeforeLift=viewHeight*(matchMedia('(max-width:600px)').matches?1.022:1.062);
        registerY=crestBeforeLift-calibration.crest;
        // The last grid row closes the contour outside the reference artwork.
        // Stop painting inside the open region, before that closure can draw a stripe across the article.
        Ae=te(); // Project the button guards into the translated grid once per resize.
        if(!Ae)return;
        e.style.setProperty('--dissolve-paint-height',(registerY+ee.y0+(ee.ny-1)*ee.cell-1)+'px');
        // The blank game section reserves the reference trailer's parallax bleed
        // (its 124/96vh stage carries a 158%-high, vertically centred still).
        const bleed=Math.min(Math.floor(viewHeight*(compact?.96:1.24)*.29*R.bleedSafety),_+p+m+h-1);
        // Registering the edge lower in our composition must not slow its
        // response to a wheel notch, especially on a narrow screen.
        const nextTop=l+_-Math.ceil(_+p+m+h-bleed);
        scrollStart=Math.max(0,nextTop-viewHeight);
        scrollEnd=nextTop+Math.ceil(g+m+h);
        if(!B)B=ScrollTrigger.create({scroller:flow,trigger:e,start:()=>scrollStart,end:()=>scrollEnd});
        else B.refresh();
        V=z(B.progress/s.finish,0,1);
        if(reduced.matches){U=1;H=0}
        Ge(true);
    }
    function draw(now,scroll,still){
        if(!B || !ee)return;
        if(still){
            W=false;U=1;H=Fe=Ne=0;V=z(B.progress/s.finish,0,1);
            oe.fill(-1e9);Ge(true);return;
        }
        const seconds=gsap.ticker.time;
        if(!W){W=true;Ie=seconds;Re=0}
        Ke(seconds);
    }
    function Je(){W=false;ge=false;pe=me=NaN}
    function pause(){Je();oe.fill(-1e9);Fe=Ne=0}
    function dispose(){pause();B?.kill();B=null;ee=null;e.style.removeProperty('--dissolve-paint-height')}
    return {measure,draw,pointer:xe,pause,dispose};
};
})();
