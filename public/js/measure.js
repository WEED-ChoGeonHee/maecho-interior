let measureModal = $('measureModal');
let mCanvas = $('measureCanvas');
let mCtx = mCanvas ? mCanvas.getContext('2d') : null;
let measureImg = new Image();

let measureMode = 'reference'; // 'reference' | 'measure'
let currentRefLine = null; // {x1, y1, x2, y2, px, mm}
let measureLines = []; // [{x1,y1,x2,y2,px,mm}]
let isMDrawing = false;
let mStartX = 0, mStartY = 0, mCurrentX = 0, mCurrentY = 0;

function openMeasureTool() {
    if (!window.currentDetailPhoto) {
        showToast('사진 정보가 없습니다.', 'error');
        return;
    }
    closePhotoDetail();

    measureImg.onload = () => {
        mCanvas.width = measureImg.naturalWidth || measureImg.width || 800;
        mCanvas.height = measureImg.naturalHeight || measureImg.height || 600;

        // Canvas is displayed via CSS to fit within the container
        mCanvas.style.maxWidth = '100%';
        mCanvas.style.height = 'auto';

        clearMeasureData();
        renderMeasureCanvas();
        $('measureModal').classList.add('open');
    };
    measureImg.src = window.currentDetailPhoto.file_path;
}

function closeMeasureModal() {
    $('measureModal').classList.remove('open');
}

function setMeasureMode(mode) {
    measureMode = mode;
    document.querySelectorAll('#measureModal .t-btn').forEach(b => b.classList.remove('on'));
    if (mode === 'reference') $('measureSetRefBtn').classList.add('on');
    else $('measureDrawBtn').classList.add('on');
}

function getMCoords(e) {
    const rect = mCanvas.getBoundingClientRect();
    const scaleX = mCanvas.width / rect.width;
    const scaleY = mCanvas.height / rect.height;

    let clientX = e.clientX;
    let clientY = e.clientY;
    if (e.touches && e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
    }

    return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
    };
}

if (mCanvas) {
    const startMDraw = (e) => {
        e.preventDefault();
        const pos = getMCoords(e);
        mStartX = mCurrentX = pos.x;
        mStartY = mCurrentY = pos.y;
        isMDrawing = true;
    };

    const moveMDraw = (e) => {
        if (!isMDrawing) return;
        e.preventDefault();
        const pos = getMCoords(e);
        mCurrentX = pos.x;
        mCurrentY = pos.y;
        renderMeasureCanvas();
        drawTempLine();
    };

    const endMDraw = (e) => {
        if (!isMDrawing) return;
        isMDrawing = false;

        const distPx = Math.hypot(mCurrentX - mStartX, mCurrentY - mStartY);
        if (distPx < 10) {
            renderMeasureCanvas();
            return;
        }

        if (measureMode === 'reference') {
            currentRefLine = { x1: mStartX, y1: mStartY, x2: mCurrentX, y2: mCurrentY, px: distPx };
            const inputVal = parseFloat($('measureRefLengthInput').value) || 2000;
            currentRefLine.mm = inputVal;
            setMeasureMode('measure');
        } else {
            if (!currentRefLine) {
                showToast('기준선을 먼저 그어주세요!', 'warning');
                setMeasureMode('reference');
                renderMeasureCanvas();
                return;
            }
            const ratio = currentRefLine.mm / currentRefLine.px;
            const calcMm = distPx * ratio;
            measureLines.push({
                x1: mStartX, y1: mStartY, x2: mCurrentX, y2: mCurrentY,
                px: distPx, mm: calcMm
            });
        }
        renderMeasureCanvas();
    };

    mCanvas.addEventListener('mousedown', startMDraw);
    mCanvas.addEventListener('mousemove', moveMDraw);
    mCanvas.addEventListener('mouseup', endMDraw);
    mCanvas.addEventListener('mouseleave', () => { if (isMDrawing) endMDraw(); });

    mCanvas.addEventListener('touchstart', startMDraw, { passive: false });
    mCanvas.addEventListener('touchmove', moveMDraw, { passive: false });
    mCanvas.addEventListener('touchend', endMDraw);
}

const measureRefInput = $('measureRefLengthInput');
if (measureRefInput) {
    measureRefInput.addEventListener('change', (e) => {
        if (currentRefLine) {
            currentRefLine.mm = parseFloat(e.target.value) || 2000;
            const ratio = currentRefLine.mm / currentRefLine.px;
            measureLines.forEach(l => {
                l.mm = l.px * ratio;
            });
            renderMeasureCanvas();
        }
    });
}

function clearMeasureData() {
    currentRefLine = null;
    measureLines = [];
    setMeasureMode('reference');
}

function clearMeasure() {
    if (!confirm('모든 선을 지우시겠습니까?')) return;
    clearMeasureData();
    renderMeasureCanvas();
}

function undoMeasure() {
    if (measureLines.length > 0) {
        measureLines.pop();
    } else if (currentRefLine) {
        currentRefLine = null;
        setMeasureMode('reference');
    }
    renderMeasureCanvas();
}

function renderMeasureCanvas() {
    if (!mCtx || !measureImg.src) return;
    mCtx.clearRect(0, 0, mCanvas.width, mCanvas.height);
    mCtx.drawImage(measureImg, 0, 0);

    if (currentRefLine) {
        drawMline(currentRefLine.x1, currentRefLine.y1, currentRefLine.x2, currentRefLine.y2, '#00ffcc', 6, `기준: ${Math.round(currentRefLine.mm)}mm`);
    }

    measureLines.forEach(l => {
        drawMline(l.x1, l.y1, l.x2, l.y2, '#ff3366', 6, `${Math.round(l.mm)}mm`);
    });
}

function drawTempLine() {
    if (measureMode === 'reference') {
        drawMline(mStartX, mStartY, mCurrentX, mCurrentY, 'rgba(0, 255, 204, 0.7)', 6);
    } else {
        if (!currentRefLine) {
            drawMline(mStartX, mStartY, mCurrentX, mCurrentY, 'rgba(255, 0, 0, 0.5)', 6, '기준없음');
            return;
        }
        const dist = Math.hypot(mCurrentX - mStartX, mCurrentY - mStartY);
        const mm = dist * (currentRefLine.mm / currentRefLine.px);
        drawMline(mStartX, mStartY, mCurrentX, mCurrentY, 'rgba(255, 51, 102, 0.7)', 6, `${Math.round(mm)}mm`);
    }
}

function drawMline(x1, y1, x2, y2, color, _ignoredWidth, text) {
    const width = Math.max(6, mCanvas.width * 0.004);
    mCtx.beginPath();
    mCtx.moveTo(x1, y1);
    mCtx.lineTo(x2, y2);
    mCtx.strokeStyle = color;
    mCtx.lineWidth = width;
    mCtx.lineCap = 'round';

    mCtx.shadowColor = 'rgba(0,0,0,0.5)';
    mCtx.shadowBlur = width;
    mCtx.stroke();
    mCtx.shadowBlur = 0;

    mCtx.beginPath();
    mCtx.arc(x1, y1, width * 1.5, 0, Math.PI * 2);
    mCtx.fillStyle = color;
    mCtx.fill();
    mCtx.beginPath();
    mCtx.arc(x2, y2, width * 1.5, 0, Math.PI * 2);
    mCtx.fill();

    if (text) {
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;

        const fontSize = Math.max(30, mCanvas.width * 0.02);
        mCtx.font = `bold ${fontSize}px sans-serif`;
        mCtx.textAlign = 'center';
        mCtx.textBaseline = 'middle';

        const metrics = mCtx.measureText(text);
        const pad = Math.max(10, fontSize * 0.3);
        const textH = fontSize;

        mCtx.fillStyle = 'rgba(0,0,0,0.7)';
        mCtx.beginPath();
        if (mCtx.roundRect) {
            mCtx.roundRect(mx - metrics.width / 2 - pad, my - textH / 2 - pad, metrics.width + pad * 2, textH + pad * 2, 8);
        } else {
            mCtx.rect(mx - metrics.width / 2 - pad, my - textH / 2 - pad, metrics.width + pad * 2, textH + pad * 2);
        }
        mCtx.fill();

        mCtx.fillStyle = '#fff';
        mCtx.fillText(text, mx, my);
    }
}

async function saveMeasureImage() {
    if (!currentRefLine && measureLines.length === 0) {
        showToast('저장할 선이 없습니다.', 'warning');
        return;
    }

    const origRoom = window.currentDetailPhoto.room || '측정됨';
    const projId = new URLSearchParams(location.search).get('id');

    mCanvas.toBlob(async b => {
        const file = new File([b], `measured-${Date.now()}.jpg`, { type: 'image/jpeg' });
        const fd = new FormData();
        fd.append('photos', file);
        fd.append('room', origRoom);

        showToast('측정 사진 저장 중...', 'info');
        try {
            const r = await fetch(`/api/photos/project/${projId}`, { method: 'POST', body: fd });
            if (r.ok) {
                showToast('측정 결과 저장 완료', 'success');
                loadPhotos();
                closeMeasureModal();
            } else {
                showToast((await r.json()).error || '저장 실패', 'error');
            }
        } catch (e) {
            showToast('네트워크 오류', 'error');
        }
    }, 'image/jpeg', 0.92);
}
