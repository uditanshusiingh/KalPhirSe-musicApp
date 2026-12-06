(() => {
/**
         * ALL NIGHT ON NH 48 - Low-Poly Indian Highway Bus Animation
         * Pure HTML5 Canvas 2D with multi-layer seamless parallax,
         * faceted low-poly geometry, truck-art bus details, and particle dust.
         */

        const canvas = document.getElementById('busSceneCanvas');
        const ctx = canvas.getContext('2d');
        

        // Animation State
        const state = {
            playing: true,
            speedMultiplier: 1.0,
            highBeam: false,
            showDust: true,
            theme: 'royal',
            time: 0,
            distance: 0,
            width: 1200,
            height: 600
        };

        // 4 Distinct Indian Highway Bus Livery Themes
        const BUS_THEMES = {
            royal: {
                upperBody: '#1a2b5c',
                roofTrim: '#e8b339',
                roofAccent: '#b8252a',
                spoiler: '#e8b339',
                lowerBase: '#132047',
                panels: ['#b8252a', '#e8b339', '#233b7a', '#8f1b20', '#d99e26', '#b8252a', '#1b2f66', '#e8b339', '#a62025', '#1d336e', '#e8b339'],
                beltBg: '#e8b339',
                beltZigzag: '#8f1b20',
                doorBg: '#e8b339',
                doorStroke: '#73171b',
                driverFrame: '#e8b339',
                valances: ['#e8b339', '#f2e0b6', '#b8252a', '#e8b339', '#f2e0b6', '#b8252a', '#e8b339'],
                cabinGlowTop: '#6b4728',
                cabinGlowBot: '#382214',
                windowFrame: '#f2e2c4'
            },
            emerald: {
                upperBody: '#14523d',
                roofTrim: '#f0e2c4',
                roofAccent: '#d99b26',
                spoiler: '#d99b26',
                lowerBase: '#0e3b2c',
                panels: ['#f0e2c4', '#d99b26', '#1c6b50', '#b54928', '#e6c26e', '#f0e2c4', '#165741', '#d99b26', '#b54928', '#14523d', '#f0e2c4'],
                beltBg: '#f0e2c4',
                beltZigzag: '#b54928',
                doorBg: '#d99b26',
                doorStroke: '#0d3628',
                driverFrame: '#d99b26',
                valances: ['#f0e2c4', '#d99b26', '#b54928', '#f0e2c4', '#d99b26', '#1c6b50', '#f0e2c4'],
                cabinGlowTop: '#634829',
                cabinGlowBot: '#302113',
                windowFrame: '#f0e2c4'
            },
            crimson: {
                upperBody: '#9e1c24',
                roofTrim: '#f2bc38',
                roofAccent: '#f5ebd6',
                spoiler: '#f2bc38',
                lowerBase: '#591117',
                panels: ['#f2bc38', '#4a1219', '#c42731', '#f5ebd6', '#d99a26', '#4a1219', '#8a171e', '#f2bc38', '#c42731', '#591117', '#f2bc38'],
                beltBg: '#f2bc38',
                beltZigzag: '#4a1219',
                doorBg: '#f2bc38',
                doorStroke: '#4a1219',
                driverFrame: '#f2bc38',
                valances: ['#f2bc38', '#f5ebd6', '#4a1219', '#f2bc38', '#f5ebd6', '#4a1219', '#f2bc38'],
                cabinGlowTop: '#6e4326',
                cabinGlowBot: '#381e12',
                windowFrame: '#f5ebd6'
            },
            teal: {
                upperBody: '#165c66',
                roofTrim: '#d48a29',
                roofAccent: '#ede0c8',
                spoiler: '#d48a29',
                lowerBase: '#10434a',
                panels: ['#d48a29', '#a84624', '#1f7885', '#ede0c8', '#c97b22', '#a84624', '#155661', '#d48a29', '#a84624', '#165c66', '#d48a29'],
                beltBg: '#ede0c8',
                beltZigzag: '#a84624',
                doorBg: '#d48a29',
                doorStroke: '#0e3c42',
                driverFrame: '#d48a29',
                valances: ['#d48a29', '#ede0c8', '#a84624', '#d48a29', '#ede0c8', '#1f7885', '#d48a29'],
                cabinGlowTop: '#63472b',
                cabinGlowBot: '#2e2014',
                windowFrame: '#ede0c8'
            }
        };

        // Logical coordinate system (1200 x 568) scaled smoothly to any container size
        const LOGICAL_W = 1200;
        const LOGICAL_H = 568;
        const ROAD_Y = 418;
        const ROAD_H = 68;

        // Dust particles array
        const dustParticles = [];

        // Pre-generated procedural low-poly world elements for seamless wrapping
        const world = {
            clouds: [],
            farHills: [],
            midHills: [],
            trees: [],
            rocks: [],
            milestones: [],
            fgElements: []
        };

        // Initialize procedural low-poly scenery
        function initWorld() {
            // 1. Faceted Low-Poly Clouds (drifting across the top sky)
            world.clouds = [
                { x: 0, y: 0, w: 420, h: 165, shade: 0 },
                { x: 340, y: -10, w: 480, h: 180, shade: 1 },
                { x: 760, y: 5, w: 460, h: 155, shade: 0 },
                { x: 1120, y: -5, w: 440, h: 170, shade: 2 }
            ];

            // 2. Distant Low-Poly Hills (warm ochre & deep brown)
            world.farHills = [
                { x: 0, w: 420, h: 185, peakOffset: 0.35, colorL: '#6e4926', colorR: '#422915', colorMid: '#57371c' },
                { x: 360, w: 380, h: 145, peakOffset: 0.55, colorL: '#593a1f', colorR: '#362111', colorMid: '#472d17' },
                { x: 690, w: 460, h: 195, peakOffset: 0.45, colorL: '#634122', colorR: '#3a2413', colorMid: '#4f331a' },
                { x: 1080, w: 400, h: 160, peakOffset: 0.5, colorL: '#52341b', colorR: '#2e1c0e', colorMid: '#402814' }
            ];

            // 3. Darker Mid-Distant Ridge
            world.midHills = [
                { x: 120, w: 340, h: 95, colorL: '#3d2515', colorR: '#24140b' },
                { x: 520, w: 420, h: 115, colorL: '#331f11', colorR: '#1e1109' },
                { x: 960, w: 380, h: 100, colorL: '#3b2414', colorR: '#22130a' }
            ];

            // 4. Midground Acacia Trees
            world.trees = [
                { x: 180, scale: 0.95 },
                { x: 540, scale: 0.78 },
                { x: 890, scale: 1.05 },
                { x: 1140, scale: 0.88 },
                { x: 1420, scale: 1.12 }
            ];

            // 5. Roadside Low-Poly Rocks & Bushes
            world.rocks = [
                { x: 110, w: 58, h: 30, type: 'rock' },
                { x: 340, w: 42, h: 24, type: 'bush' },
                { x: 620, w: 72, h: 36, type: 'rock' },
                { x: 980, w: 64, h: 32, type: 'bush' },
                { x: 1100, w: 80, h: 38, type: 'rock' },
                { x: 1350, w: 50, h: 26, type: 'rock' }
            ];

            // 6. NH 48 Milestones
            world.milestones = [
                { x: 420, km: '148' },
                { x: 1180, km: '147' }
            ];

            // 7. Foreground fast-scrolling silhouettes (bottom edge)
            world.fgElements = [
                { x: 150, w: 120, h: 42, type: 'rock' },
                { x: 430, w: 48, h: 28, type: 'grass' },
                { x: 760, w: 62, h: 38, type: 'grass' },
                { x: 1020, w: 95, h: 34, type: 'rock' },
                { x: 1320, w: 55, h: 30, type: 'grass' }
            ];
        }

        // Resize canvas for crisp Retina/HiDPI rendering
        function resizeCanvas() {
            const width = window.innerWidth;
            const height = window.innerHeight;
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = width * dpr;
            canvas.height = height * dpr;
            state.width = canvas.width;
            state.height = canvas.height;
        }

        // Helper: Draw a filled polygon from array of [x, y] points
        function drawPoly(points, fillStyle, strokeStyle = null, lineWidth = 1) {
            ctx.beginPath();
            ctx.moveTo(points[0][0], points[0][1]);
            for (let i = 1; i < points.length; i++) {
                ctx.lineTo(points[i][0], points[i][1]);
            }
            ctx.closePath();
            if (fillStyle) {
                ctx.fillStyle = fillStyle;
                ctx.fill();
            }
            if (strokeStyle) {
                ctx.strokeStyle = strokeStyle;
                ctx.lineWidth = lineWidth;
                ctx.stroke();
            }
        }

        // --- LAYER 1: SKY & FACETED CLOUDS ---
        function drawSky() {
            const skyGrad = ctx.createLinearGradient(0, 0, 0, ROAD_Y);
            skyGrad.addColorStop(0, '#1e1612');
            skyGrad.addColorStop(0.45, '#47342b');
            skyGrad.addColorStop(0.78, '#6e5244');
            skyGrad.addColorStop(1, '#4a3222');
            ctx.fillStyle = skyGrad;
            ctx.fillRect(0, 0, LOGICAL_W, ROAD_Y);

            // Subtle warm atmospheric glow behind the hills
            const horizonGlow = ctx.createRadialGradient(LOGICAL_W * 0.72, ROAD_Y - 120, 20, LOGICAL_W * 0.72, ROAD_Y - 120, 420);
            horizonGlow.addColorStop(0, 'rgba(186, 134, 96, 0.22)');
            horizonGlow.addColorStop(1, 'rgba(186, 134, 96, 0)');
            ctx.fillStyle = horizonGlow;
            ctx.fillRect(0, 0, LOGICAL_W, ROAD_Y);

            // Drifting Low-Poly Cloud Formations
            const cloudWrap = 1560;
            const cloudOffset = (state.distance * 0.045) % cloudWrap;

            world.clouds.forEach(c => {
                let cx = ((c.x - cloudOffset) % cloudWrap + cloudWrap) % cloudWrap - 360;
                drawLowPolyCloud(cx, c.y, c.w, c.h, c.shade);
            });
        }

        function drawLowPolyCloud(x, y, w, h, shade) {
            const palettes = [
                ['#2c221d', '#3b2e27', '#4d3c33', '#231b17'],
                ['#332721', '#45362e', '#57453b', '#281f1a'],
                ['#281f1b', '#382b24', '#4a3930', '#1f1714']
            ];
            const p = palettes[shade % palettes.length];

            // Faceted cloud triangles hanging from top
            drawPoly([[x, y], [x + w * 0.3, y], [x + w * 0.18, y + h * 0.72]], p[0]);
            drawPoly([[x + w * 0.3, y], [x + w * 0.58, y], [x + w * 0.44, y + h * 0.92]], p[1]);
            drawPoly([[x + w * 0.3, y], [x + w * 0.18, y + h * 0.72], [x + w * 0.44, y + h * 0.92]], p[2]);
            drawPoly([[x + w * 0.58, y], [x + w * 0.85, y], [x + w * 0.72, y + h * 0.82]], p[0]);
            drawPoly([[x + w * 0.58, y], [x + w * 0.44, y + h * 0.92], [x + w * 0.72, y + h * 0.82]], p[3]);
            drawPoly([[x + w * 0.85, y], [x + w, y], [x + w * 0.72, y + h * 0.82]], p[1]);
            drawPoly([[x + w * 0.18, y + h * 0.72], [x + w * 0.44, y + h * 0.92], [x + w * 0.32, y + h]], p[3]);
            drawPoly([[x + w * 0.44, y + h * 0.92], [x + w * 0.72, y + h * 0.82], [x + w * 0.62, y + h * 0.96]], p[2]);
        }

        // --- LAYER 2: DISTANT LOW-POLY HILLS ---
        function drawHills() {
            const farWrap = 1480;
            const farOffset = (state.distance * 0.14) % farWrap;

            world.farHills.forEach(h => {
                let hx = ((h.x - farOffset) % farWrap + farWrap) % farWrap - 360;
                const baseY = ROAD_Y - 32;
                const peakX = hx + h.w * h.peakOffset;
                const peakY = baseY - h.h;

                // Left sunlit facet
                drawPoly([[hx, baseY], [peakX, peakY], [hx + h.w * 0.48, baseY]], h.colorL);
                // Mid facet
                drawPoly([[peakX, peakY], [hx + h.w * 0.72, baseY - h.h * 0.45], [hx + h.w * 0.48, baseY]], h.colorMid);
                // Right shadowed facet
                drawPoly([[peakX, peakY], [hx + h.w, baseY], [hx + h.w * 0.72, baseY - h.h * 0.45]], h.colorR);
                drawPoly([[hx + h.w * 0.48, baseY], [hx + h.w * 0.72, baseY - h.h * 0.45], [hx + h.w, baseY]], '#2d1b0e');
            });

            // Darker mid-distant ridge
            const midWrap = 1380;
            const midOffset = (state.distance * 0.24) % midWrap;
            world.midHills.forEach(h => {
                let hx = ((h.x - midOffset) % midWrap + midWrap) % midWrap - 300;
                const baseY = ROAD_Y - 22;
                drawPoly([[hx, baseY], [hx + h.w * 0.42, baseY - h.h], [hx + h.w * 0.6, baseY]], h.colorL);
                drawPoly([[hx + h.w * 0.42, baseY - h.h], [hx + h.w, baseY], [hx + h.w * 0.6, baseY]], h.colorR);
            });

            // Ground shoulder strip between hills and highway
            const groundGrad = ctx.createLinearGradient(0, ROAD_Y - 38, 0, ROAD_Y);
            groundGrad.addColorStop(0, '#4f351e');
            groundGrad.addColorStop(1, '#332113');
            ctx.fillStyle = groundGrad;
            ctx.fillRect(0, ROAD_Y - 38, LOGICAL_W, 38);
        }

        // --- LAYER 3: MIDGROUND TREES, ROCKS & MILESTONES ---
        function drawMidground() {
            const wrap = 1600;
            const offset = (state.distance * 0.52) % wrap;

            // Acacia Trees
            world.trees.forEach(t => {
                let tx = ((t.x - offset) % wrap + wrap) % wrap - 200;
                drawAcaciaTree(tx, ROAD_Y - 22, t.scale);
            });

            // Rocks & Bushes
            const rockOffset = (state.distance * 0.65) % wrap;
            world.rocks.forEach(r => {
                let rx = ((r.x - rockOffset) % wrap + wrap) % wrap - 150;
                if (r.type === 'rock') {
                    drawLowPolyRock(rx, ROAD_Y - 8, r.w, r.h, '#4a3522', '#2b1e13');
                } else {
                    drawLowPolyRock(rx, ROAD_Y - 10, r.w, r.h, '#4d471d', '#2b2810');
                }
            });

            // NH 48 Milestones
            const mileWrap = 1800;
            const mileOffset = (state.distance * 0.78) % mileWrap;
            world.milestones.forEach(m => {
                let mx = ((m.x - mileOffset) % mileWrap + mileWrap) % mileWrap - 100;
                drawMilestone(mx, ROAD_Y - 4, m.km);
            });
        }

        function drawAcaciaTree(x, y, s) {
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(s, s);

            // Trunk & branches
            drawPoly([[-5, 0], [-2, -55], [4, -55], [6, 0]], '#291a10');
            drawPoly([[-1, -42], [-22, -62], [-18, -65], [2, -46]], '#291a10');
            drawPoly([[2, -45], [24, -64], [20, -67], [-1, -48]], '#21140c');

            // Low-poly umbrella canopy
            drawPoly([[-46, -62], [-18, -86], [12, -88], [48, -64], [26, -54], [-28, -54]], '#4d4a1b');
            drawPoly([[-46, -62], [-18, -86], [-6, -62]], '#666124');
            drawPoly([[-18, -86], [12, -88], [18, -64], [-6, -62]], '#595520');
            drawPoly([[12, -88], [48, -64], [18, -64]], '#3d3a15');
            drawPoly([[-28, -54], [-6, -62], [18, -64], [26, -54]], '#2b290f');

            ctx.restore();
        }

        function drawLowPolyRock(x, y, w, h, colorLight, colorDark) {
            drawPoly([[x, y], [x + w * 0.35, y - h], [x + w * 0.55, y]], colorLight);
            drawPoly([[x + w * 0.35, y - h], [x + w * 0.8, y - h * 0.72], [x + w, y], [x + w * 0.55, y]], colorDark);
        }

        function drawMilestone(x, y, km) {
            // Classic Indian National Highway yellow-top white-bottom milestone
            ctx.fillStyle = '#c4b8a5';
            ctx.fillRect(x - 11, y - 22, 22, 22);
            ctx.beginPath();
            ctx.arc(x, y - 22, 11, Math.PI, 0);
            ctx.fillStyle = '#d99b26';
            ctx.fill();

            ctx.fillStyle = '#1f1610';
            ctx.font = 'bold 7px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('NH48', x, y - 24);
            ctx.font = 'bold 8px Inter, sans-serif';
            ctx.fillText(km, x, y - 9);
        }

        // --- LAYER 4: HIGHWAY ASPHALT & LANE MARKINGS ---
        function drawHighway() {
            // Asphalt road surface
            const roadGrad = ctx.createLinearGradient(0, ROAD_Y, 0, ROAD_Y + ROAD_H);
            roadGrad.addColorStop(0, '#2a221e');
            roadGrad.addColorStop(0.5, '#332a25');
            roadGrad.addColorStop(1, '#211a17');
            ctx.fillStyle = roadGrad;
            ctx.fillRect(0, ROAD_Y, LOGICAL_W, ROAD_H);

            // Top & bottom crisp highway shoulder lines
            ctx.fillStyle = 'rgba(220, 208, 192, 0.35)';
            ctx.fillRect(0, ROAD_Y + 4, LOGICAL_W, 2);
            ctx.fillStyle = 'rgba(220, 208, 192, 0.45)';
            ctx.fillRect(0, ROAD_Y + ROAD_H - 6, LOGICAL_W, 2.5);

            // Fast-scrolling dashed center lane markings
            const dashPeriod = 110;
            const dashLen = 46;
            const dashOffset = (state.distance * 1.45) % dashPeriod;
            ctx.fillStyle = 'rgba(235, 222, 204, 0.65)';
            for (let x = -dashOffset; x < LOGICAL_W + dashPeriod; x += dashPeriod) {
                ctx.fillRect(x, ROAD_Y + ROAD_H * 0.5 - 1.5, dashLen, 3);
            }

            // Below road dark earthy foreground strip
            const fgGrad = ctx.createLinearGradient(0, ROAD_Y + ROAD_H, 0, LOGICAL_H);
            fgGrad.addColorStop(0, '#241811');
            fgGrad.addColorStop(1, '#110c09');
            ctx.fillStyle = fgGrad;
            ctx.fillRect(0, ROAD_Y + ROAD_H, LOGICAL_W, LOGICAL_H - (ROAD_Y + ROAD_H));
        }

        // --- DUST PARTICLES BEHIND REAR TIRES ---
        function updateAndDrawDust(busX, busY) {
            if (!state.showDust) return;

            // Spawn new dust particles when playing
            if (state.playing && Math.random() < 0.65 * state.speedMultiplier) {
                dustParticles.push({
                    x: busX + 125 + (Math.random() - 0.5) * 16,
                    y: busY + 148 + (Math.random() - 0.5) * 8,
                    vx: -(3.2 + Math.random() * 2.5) * state.speedMultiplier,
                    vy: -(0.3 + Math.random() * 0.7),
                    size: 5 + Math.random() * 10,
                    alpha: 0.28 + Math.random() * 0.16
                });
            }

            for (let i = dustParticles.length - 1; i >= 0; i--) {
                const p = dustParticles[i];
                if (state.playing) {
                    p.x += p.vx;
                    p.y += p.vy;
                    p.size += 0.28;
                    p.alpha -= 0.008;
                }
                if (p.alpha <= 0) {
                    dustParticles.splice(i, 1);
                    continue;
                }
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(176, 134, 96, ${p.alpha})`;
                ctx.fill();
            }
        }

        // --- THE LOW-POLY INDIAN BUS (TRUCK-ART AESTHETICS) ---
        function drawIndianBus() {
            const busBaseX = 330;
            const busBaseY = ROAD_Y - 118;

            // Realistic subtle suspension bounce & pitch
            const bounce = Math.sin(state.time * 11 * state.speedMultiplier) * 1.8
                         + Math.sin(state.time * 23 * state.speedMultiplier) * 0.7;
            const pitch = Math.sin(state.time * 7 * state.speedMultiplier) * 0.0045;

            // Dust behind rear wheel
            updateAndDrawDust(busBaseX, busBaseY);

            // Soft ground shadow beneath bus
            ctx.fillStyle = 'rgba(8, 5, 3, 0.72)';
            ctx.beginPath();
            ctx.ellipse(busBaseX + 245, ROAD_Y + 34, 245, 14, 0, 0, Math.PI * 2);
            ctx.fill();

            // --- HEADLIGHT VOLUMETRIC CONE (drawn before bus front or layered cleanly) ---
            const beamLength = state.highBeam ? 430 : 250;
            const beamSpread = state.highBeam ? 98 : 62;
            const beamAlpha = state.highBeam ? 0.36 : 0.22;

            ctx.save();
            ctx.translate(busBaseX + 478, busBaseY + 114 + bounce);
            ctx.rotate(pitch);

            const beamGrad = ctx.createLinearGradient(0, 0, beamLength, 20);
            beamGrad.addColorStop(0, `rgba(255, 242, 194, ${beamAlpha + 0.18})`);
            beamGrad.addColorStop(0.45, `rgba(255, 214, 130, ${beamAlpha * 0.6})`);
            beamGrad.addColorStop(1, 'rgba(255, 200, 110, 0)');

            ctx.beginPath();
            ctx.moveTo(0, -8);
            ctx.lineTo(beamLength, -beamSpread * 0.45);
            ctx.lineTo(beamLength, beamSpread * 0.65);
            ctx.lineTo(0, 10);
            ctx.closePath();
            ctx.fillStyle = beamGrad;
            ctx.fill();

            // Subtle asphalt headlight reflection
            const roadRefGrad = ctx.createRadialGradient(beamLength * 0.42, 32, 10, beamLength * 0.42, 32, beamLength * 0.5);
            roadRefGrad.addColorStop(0, `rgba(255, 218, 140, ${state.highBeam ? 0.24 : 0.14})`);
            roadRefGrad.addColorStop(1, 'rgba(255, 218, 140, 0)');
            ctx.fillStyle = roadRefGrad;
            ctx.fillRect(-10, 14, beamLength, 38);
            ctx.restore();

            // --- MAIN BUS BODY (with suspension bounce & pitch) ---
            ctx.save();
            ctx.translate(busBaseX, busBaseY + bounce);
            ctx.rotate(pitch);

            // 1. ROOF LUGGAGE RACK & LOADED CARGO (subtle secondary bob)
            const cargoBob = Math.sin(state.time * 11 * state.speedMultiplier - 0.5) * 0.8;
            ctx.save();
            ctx.translate(0, cargoBob);

            // Wooden crates
            // Crate 1 (left)
            ctx.fillStyle = '#c48a47';
            ctx.fillRect(42, -38, 46, 32);
            ctx.fillStyle = '#9e6a32';
            ctx.fillRect(42, -38, 46, 7);
            ctx.strokeStyle = '#5c3a18';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(42, -38, 46, 32);
            ctx.beginPath();
            ctx.moveTo(65, -38); ctx.lineTo(65, -6);
            ctx.stroke();

            // Crate 2 (tall crate)
            ctx.fillStyle = '#d49448';
            ctx.fillRect(92, -48, 44, 42);
            ctx.fillStyle = '#a87032';
            ctx.fillRect(124, -48, 12, 42);
            ctx.strokeStyle = '#5c3a18';
            ctx.strokeRect(92, -48, 44, 42);

            // Suitcase / Brown trunk
            ctx.fillStyle = '#a6572e';
            ctx.fillRect(140, -34, 48, 28);
            ctx.fillStyle = '#7d3e1e';
            ctx.fillRect(140, -24, 48, 4);
            ctx.strokeStyle = '#472210';
            ctx.strokeRect(140, -34, 48, 28);

            // Terracotta Matka / Pot
            drawPoly([[196, -6], [190, -22], [198, -34], [216, -34], [224, -22], [218, -6]], '#c96b38');
            drawPoly([[202, -34], [200, -40], [214, -40], [212, -34]], '#a85325');
            drawPoly([[190, -22], [224, -22], [218, -6], [196, -6]], '#a65023');

            // Strapped Tarp Bundle (right)
            drawPoly([[226, -6], [232, -30], [268, -32], [288, -16], [288, -6]], '#6b6d54');
            drawPoly([[232, -30], [268, -32], [276, -20], [236, -18]], '#85886c');
            // Straps
            ctx.strokeStyle = '#332418';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(246, -31); ctx.lineTo(246, -6);
            ctx.moveTo(266, -31); ctx.lineTo(266, -6);
            ctx.stroke();

            // Metal Roof Rack Frame
            ctx.strokeStyle = '#261a14';
            ctx.lineWidth = 3;
            ctx.strokeRect(32, -16, 260, 11);
            for (let rx = 52; rx < 290; rx += 26) {
                ctx.beginPath();
                ctx.moveTo(rx, -16);
                ctx.lineTo(rx, -5);
                ctx.stroke();
            }
            ctx.restore();

            // Front Roof Spoiler / Wind Deflector
            const t = BUS_THEMES[state.theme];
            drawPoly([[292, -16], [304, -16], [312, -4], [292, -4]], t.spoiler);

            // 2. MAIN BUS SHELL
            // Upper Body
            drawPoly([
                [10, 0],
                [466, 0],
                [478, 72],
                [482, 132],
                [10, 132]
            ], t.upperBody);

            // Roof Trim Band
            ctx.fillStyle = t.roofTrim;
            ctx.fillRect(10, 0, 456, 11);
            // Decorative accent line under roof
            ctx.fillStyle = t.roofAccent;
            ctx.fillRect(10, 11, 456, 4);

            // 3. LOWER TRUCK-ART GEOMETRIC LIVERY (Triangles & Stripes)
            ctx.save();
            // Clip to lower body panel
            ctx.beginPath();
            ctx.rect(10, 80, 472, 52);
            ctx.clip();

            // Base lower color
            ctx.fillStyle = t.lowerBase;
            ctx.fillRect(10, 80, 472, 52);

            // Geometric vibrant truck-art polygons
            const p = t.panels;
            drawPoly([[10, 80], [95, 80], [45, 132], [10, 132]], p[0]);
            drawPoly([[10, 132], [95, 80], [140, 110], [85, 132]], p[1]);
            drawPoly([[45, 132], [125, 95], [165, 132]], p[2]);
            drawPoly([[140, 80], [215, 80], [185, 132], [115, 132]], p[3]);
            drawPoly([[185, 80], [235, 132], [165, 132]], p[4]);
            drawPoly([[215, 80], [345, 80], [310, 112], [235, 112]], p[5]);
            drawPoly([[215, 112], [310, 112], [295, 132], [200, 132]], p[6]);
            drawPoly([[310, 112], [365, 80], [395, 132], [295, 132]], p[7]);
            drawPoly([[345, 80], [435, 80], [395, 122]], p[8]);
            drawPoly([[395, 122], [435, 80], [482, 80], [482, 132], [395, 132]], p[9]);
            drawPoly([[420, 84], [468, 84], [458, 102], [430, 102]], p[10]);
            ctx.restore();

            // Decorative Mid-Body Beltline Pattern (folk border)
            ctx.fillStyle = t.beltBg;
            ctx.fillRect(10, 74, 466, 7);
            for (let bx = 14; bx < 470; bx += 14) {
                drawPoly([[bx, 81], [bx + 7, 74], [bx + 14, 81]], t.beltZigzag);
            }

            // 4. REAR PASSENGER DOOR (left side)
            ctx.fillStyle = t.doorBg;
            ctx.fillRect(58, 22, 34, 54);
            ctx.fillStyle = '#2e221b';
            ctx.fillRect(63, 27, 24, 34);
            ctx.strokeStyle = t.doorStroke;
            ctx.lineWidth = 2;
            ctx.strokeRect(58, 22, 34, 54);

            // 5. 7 SIDE WINDOWS WITH ARCHED VALANCES & PASSENGERS
            const passengerShirts = ['#d95980', '#4caf50', '#f2c94c', '#9b6bc2', '#e07a5f', '#56ccf2', '#f2994a'];

            // Rear small window (before door)
            drawBusWindow(18, 22, 32, 42, t.valances[6], null, t);

            // 6 Main side windows (total 7 passenger windows)
            for (let i = 0; i < 6; i++) {
                const wx = 102 + i * 48;
                drawBusWindow(wx, 22, 40, 42, t.valances[i], i < 4 ? passengerShirts[i] : null, t);
            }

            // 6. FRONT DRIVER CABIN & WINDSHIELD
            // Driver side window
            ctx.fillStyle = '#2b2019';
            ctx.fillRect(402, 22, 36, 44);
            // Driver silhouette
            ctx.fillStyle = '#d49a6a'; // head
            ctx.beginPath();
            ctx.arc(414, 44, 6.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#1f1612'; // hair
            ctx.beginPath();
            ctx.arc(412, 42, 6.5, Math.PI * 0.8, Math.PI * 1.9);
            ctx.fill();
            ctx.fillStyle = '#c9d6df'; // shirt
            drawPoly([[406, 66], [409, 51], [420, 51], [424, 66]], '#c9d6df');
            // Steering wheel
            ctx.strokeStyle = '#1a1410';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(426, 62);
            ctx.lineTo(435, 52);
            ctx.stroke();
            // Window frame
            ctx.strokeStyle = t.driverFrame;
            ctx.lineWidth = 3;
            ctx.strokeRect(402, 22, 36, 44);

            // Front Windshield (slanted)
            drawPoly([[446, 20], [468, 20], [475, 66], [446, 66]], '#3d2c20');
            drawPoly([[449, 23], [465, 23], [470, 62], [449, 62]], '#594230');
            // Subtle warm sky reflection on windshield
            drawPoly([[451, 25], [462, 25], [456, 48], [451, 48]], 'rgba(255, 210, 150, 0.25)');

            // Side Rear-View Mirror
            ctx.strokeStyle = '#1a1410';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(466, 26);
            ctx.lineTo(484, 22);
            ctx.lineTo(484, 38);
            ctx.stroke();
            ctx.fillStyle = '#29201a';
            ctx.fillRect(481, 20, 7, 16);

            // 7. REAR VERTICAL LADDER
            ctx.strokeStyle = '#1c1512';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(6, -12);
            ctx.lineTo(6, 126);
            ctx.stroke();
            for (let ly = 2; ly < 120; ly += 16) {
                ctx.beginPath();
                ctx.moveTo(6, ly);
                ctx.lineTo(13, ly);
                ctx.stroke();
            }

            // 8. LIGHTS (Tail light, Marker lights, Headlight)
            // Glowing Red Tail Light
            ctx.fillStyle = '#ff2a1a';
            ctx.fillRect(6, 98, 5, 14);
            const tailGlow = ctx.createRadialGradient(6, 105, 2, 6, 105, 24);
            tailGlow.addColorStop(0, 'rgba(255, 42, 26, 0.75)');
            tailGlow.addColorStop(1, 'rgba(255, 42, 26, 0)');
            ctx.fillStyle = tailGlow;
            ctx.fillRect(-18, 80, 48, 48);

            // Warm Amber Roof/Side Marker Lights
            ctx.fillStyle = '#ffbf3b';
            ctx.fillRect(468, 86, 6, 8);
            ctx.fillRect(466, 3, 5, 5);

            // Bright Headlight Lens
            ctx.fillStyle = '#fff9db';
            ctx.fillRect(476, 108, 7, 11);

            // Front & Rear Bumpers
            ctx.fillStyle = '#524943';
            ctx.fillRect(468, 124, 18, 8);
            ctx.fillRect(4, 122, 14, 10);

            // Wheel Arch Cutouts
            ctx.fillStyle = '#17100c';
            ctx.beginPath();
            ctx.arc(138, 132, 31, Math.PI, 0);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(400, 132, 31, Math.PI, 0);
            ctx.fill();

            ctx.restore(); // End bus body transform

            // 9. SPINNING WHEELS (fixed to road level with minimal vertical jitter)
            const wheelAngle = state.distance * 0.068;
            drawWheel(busBaseX + 138, ROAD_Y + 14, 27, wheelAngle);
            drawWheel(busBaseX + 400, ROAD_Y + 14, 27, wheelAngle);
        }

        // Helper: Draw a single ornate bus window with arched valance & optional passenger
        function drawBusWindow(x, y, w, h, valanceColor, passengerColor, theme) {
            // Window interior
            ctx.fillStyle = '#291e18';
            ctx.fillRect(x, y, w, h);

            // Warm glowing interior cabin light
            const intGrad = ctx.createLinearGradient(x, y, x, y + h);
            intGrad.addColorStop(0, theme.cabinGlowTop);
            intGrad.addColorStop(1, theme.cabinGlowBot);
            ctx.fillStyle = intGrad;
            ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

            // Seated stylized low-poly passenger
            if (passengerColor) {
                // Head
                ctx.fillStyle = '#7a5238';
                ctx.fillRect(x + w * 0.3, y + h - 22, 11, 11);
                // Shoulders/Shirt
                ctx.fillStyle = passengerColor;
                ctx.fillRect(x + w * 0.25, y + h - 11, 15, 10);
            }

            // Decorative Arched / Faceted Valance Curtain at top of window
            drawPoly([
                [x + 2, y + 2],
                [x + w - 2, y + 2],
                [x + w - 2, y + 14],
                [x + w * 0.5, y + 6],
                [x + 2, y + 14]
            ], valanceColor);

            // Window horizontal divider bar
            ctx.fillStyle = theme.windowFrame;
            ctx.fillRect(x, y + h * 0.52, w, 2.5);

            // Window outer frame
            ctx.strokeStyle = theme.windowFrame;
            ctx.lineWidth = 2.5;
            ctx.strokeRect(x, y, w, h);
        }

        // Helper: Draw spinning low-poly wheel with rotating spokes
        function drawWheel(cx, cy, r, angle) {
            ctx.save();
            ctx.translate(cx, cy);

            // Outer rubber tire
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fillStyle = '#1c1714';
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#332a24';
            ctx.stroke();

            // Inner rim
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
            ctx.fillStyle = '#736559';
            ctx.fill();

            // Rotating spokes / lug bolts
            ctx.rotate(angle);
            ctx.strokeStyle = '#29221d';
            ctx.lineWidth = 2.5;
            for (let i = 0; i < 6; i++) {
                const a = (i * Math.PI) / 3;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52);
                ctx.stroke();
            }

            // Center hubcap
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
            ctx.fillStyle = '#b5a698';
            ctx.fill();

            ctx.restore();
        }

        // --- FOREGROUND FAST-SCROLLING SILHOUETTES ---
        function drawForeground() {
            const wrap = 1500;
            const offset = (state.distance * 1.85) % wrap;

            world.fgElements.forEach(el => {
                let fx = ((el.x - offset) % wrap + wrap) % wrap - 180;
                const fy = ROAD_Y + ROAD_H + 54;
                if (el.type === 'rock') {
                    drawLowPolyRock(fx, fy, el.w, el.h, '#1c130e', '#120c09');
                } else {
                    // Grass tuft silhouette
                    drawPoly([[fx, fy], [fx - 12, fy - el.h], [fx + 4, fy - el.h * 0.4], [fx + 14, fy - el.h * 0.9], [fx + 22, fy]], '#1a120d');
                }
            });
        }

        // --- MAIN ANIMATION LOOP (60fps) ---
        let lastTimestamp = 0;
        function animate(timestamp) {
            if (!lastTimestamp) lastTimestamp = timestamp;
            const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
            lastTimestamp = timestamp;

            if (state.playing) {
                state.time += dt;
                state.distance += 240 * state.speedMultiplier * dt;
            }

            // Scale logical coordinates to fit canvas cleanly
            ctx.save();
            const scale = Math.max(state.width / LOGICAL_W, state.height / LOGICAL_H);
            ctx.translate(
                (state.width - LOGICAL_W * scale) / 2,
                (state.height - LOGICAL_H * scale) / 2
            );
            ctx.scale(scale, scale);

            // Render all layers in depth order
            drawSky();
            drawHills();
            drawMidground();
            drawHighway();
            drawIndianBus();
            drawForeground();

            // Subtle atmospheric dust haze overlay when enabled
            if (state.showDust) {
                const hazeGrad = ctx.createLinearGradient(0, ROAD_Y - 80, 0, ROAD_Y + 40);
                hazeGrad.addColorStop(0, 'rgba(180, 128, 86, 0)');
                hazeGrad.addColorStop(0.5, 'rgba(180, 128, 86, 0.08)');
                hazeGrad.addColorStop(1, 'rgba(180, 128, 86, 0)');
                ctx.fillStyle = hazeGrad;
                ctx.fillRect(0, ROAD_Y - 80, LOGICAL_W, 120);
            }

            ctx.restore();
            requestAnimationFrame(animate);
        }

        const busPlayPause = document.getElementById('busPlayPause');
        const busPlayIcon = document.getElementById('busPlayIcon');
        const busPlayText = document.getElementById('busPlayText');

        busPlayPause.addEventListener('click', () => {
            state.playing = !state.playing;
            busPlayIcon.textContent = state.playing ? '❚❚' : '▶';
            busPlayText.textContent = state.playing ? 'Pause Animation' : 'Play Animation';
            busPlayPause.setAttribute('aria-pressed', String(state.playing));
        });

        document.querySelectorAll('[data-bus-speed]').forEach((button) => {
            button.addEventListener('click', () => {
                state.speedMultiplier = Number(button.dataset.busSpeed);
                document.querySelectorAll('[data-bus-speed]').forEach((option) => {
                    const active = option === button;
                    option.classList.toggle('is-active', active);
                    option.setAttribute('aria-pressed', String(active));
                });
            });
        });

        const busHighBeam = document.getElementById('busHighBeam');
        busHighBeam.addEventListener('click', () => {
            state.highBeam = !state.highBeam;
            busHighBeam.classList.toggle('is-active', state.highBeam);
            busHighBeam.setAttribute('aria-pressed', String(state.highBeam));
        });

        const busDust = document.getElementById('busDust');
        busDust.addEventListener('click', () => {
            state.showDust = !state.showDust;
            busDust.classList.toggle('is-active', state.showDust);
            busDust.setAttribute('aria-pressed', String(state.showDust));
        });

        document.querySelectorAll('[data-bus-theme]').forEach((button) => {
            button.addEventListener('click', () => {
                state.theme = button.dataset.busTheme;
                document.querySelectorAll('[data-bus-theme]').forEach((option) => {
                    const active = option === button;
                    option.classList.toggle('is-active', active);
                    option.setAttribute('aria-pressed', String(active));
                });
            });
        });

        window.addEventListener('resize', resizeCanvas, { passive: true });
        initWorld();
        resizeCanvas();
        requestAnimationFrame(animate);
})();
