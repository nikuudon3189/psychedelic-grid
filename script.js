const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const video = document.getElementById('video');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');

// グリッド設定
const gridConfig = {
    cellSize: 10, // グリッドセルの基本サイズ（罫線含む）
    borderWidth: 1, // 罫線の幅
    animationSpeed: 0.02,
    colorIntensity: 1.0
};

// グリッド配列（先に宣言）
let grid = [];

// カメラデータ用のCanvas
const videoCanvas = document.createElement('canvas');
const videoCtx = videoCanvas.getContext('2d');
let videoData = null;

// グリッドセルクラス
class GridCell {
    constructor(col, row, x, y) {
        this.col = col;
        this.row = row;
        this.x = x; // グリッド位置（左上角）
        this.y = y; // グリッド位置（左上角）
        this.animationPhase = Math.random() * Math.PI * 2;
        // 青色中心の色相を設定（180-240度の範囲：シアンから青）
        // 位置に基づいてグラデーション効果を追加
        const positionFactor = (col + row) / 200;
        this.baseHue = 200 + positionFactor * 40 + Math.random() * 20; // 180-240度の範囲
        this.hue = this.baseHue;
        this.baseSaturation = 70 + Math.random() * 20; // 基本彩度（70-90%）
        this.animationSpeed = 0.01 + Math.random() * 0.02;
        this.hueShift = (Math.random() - 0.5) * 15; // 色相のシフト範囲を狭める（青色系に留める）
    }

    update() {
        // サイズアニメーション（グリッドセル内でサイズが変化）
        this.animationPhase += this.animationSpeed;
        
        // 色相のアニメーション（青色系の範囲内で変化）
        this.hue = (this.baseHue + Math.sin(this.animationPhase * 0.5) * this.hueShift) % 360;
    }

    draw() {
        const brightness = this.getBrightness();
        
        // 明度に基づいてサイズを調整（暗い部分は大きく、明るい部分は小さく）
        // ただし、グリッドセルの境界内に収める
        const maxSize = gridConfig.cellSize - gridConfig.borderWidth;
        const minSize = maxSize * 0.3;
        const sizeVariation = Math.sin(this.animationPhase) * (maxSize * 0.2);
        const baseSize = minSize + (maxSize - minSize) * (0.3 + (1 - brightness) * 0.7);
        const currentSize = Math.max(minSize, Math.min(maxSize, baseSize + sizeVariation));
        
        // セルの中心位置
        const centerX = this.x + gridConfig.cellSize / 2;
        const centerY = this.y + gridConfig.cellSize / 2;
        
        // カメラの明度に基づいて青色の濃淡を調整
        // 暗い部分（brightnessが低い）→ 濃い青色（明度が低い、彩度が高い）
        // 明るい部分（brightnessが高い）→ 薄い青色（明度が高い、彩度が低め）
        let finalLightness, finalSaturation;
        
        if (brightness < 0.5) {
            // 暗い部分：濃い青色
            finalLightness = 25 + brightness * 20; // 25-35%の範囲
            finalSaturation = 80 + brightness * 20; // 80-90%の範囲（高彩度）
        } else {
            // 明るい部分：薄い青色
            finalLightness = 50 + (brightness - 0.5) * 40; // 50-90%の範囲
            finalSaturation = 60 + (brightness - 0.5) * 20; // 60-80%の範囲（中程度の彩度）
        }
        
        // アニメーションによる微細な変化を追加
        finalLightness += Math.sin(this.animationPhase * 0.3) * 3;
        finalLightness = Math.max(20, Math.min(85, finalLightness));
        finalSaturation = Math.max(50, Math.min(95, finalSaturation));
        
        // 青色系の色を描画
        ctx.fillStyle = `hsl(${this.hue}, ${finalSaturation}%, ${finalLightness}%)`;
        ctx.fillRect(
            centerX - currentSize / 2,
            centerY - currentSize / 2,
            currentSize,
            currentSize
        );
    }

    getBrightness() {
        if (!videoData) return 0.5;
        
        // セルの中心位置を使用
        const centerX = this.x + gridConfig.cellSize / 2;
        const centerY = this.y + gridConfig.cellSize / 2;
        
        const pixelX = Math.floor((centerX / canvas.width) * videoCanvas.width);
        const pixelY = Math.floor((centerY / canvas.height) * videoCanvas.height);
        
        if (pixelX < 0 || pixelX >= videoCanvas.width || 
            pixelY < 0 || pixelY >= videoCanvas.height) {
            return 0.5;
        }
        
        const index = (pixelY * videoCanvas.width + pixelX) * 4;
        const r = videoData.data[index];
        const g = videoData.data[index + 1];
        const b = videoData.data[index + 2];
        
        // 明度を計算（0-1の範囲）
        const brightness = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
        // コントラストを強調（シルエットをより明確に）
        return Math.pow(brightness, 1.5);
    }
}

// Canvasサイズを設定
function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    generateGrid(); // リサイズ時にグリッドを再生成
}

// グリッド生成関数
function generateGrid() {
    grid = [];
    const cellSize = gridConfig.cellSize;
    const cols = Math.ceil(canvas.width / cellSize);
    const rows = Math.ceil(canvas.height / cellSize);
    
    // 規則的なグリッドを生成（重ならない、余白もない）
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            const x = col * cellSize;
            const y = row * cellSize;
            grid.push(new GridCell(col, row, x, y));
        }
    }
}

// 初期化
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// カメラデータを更新
function updateVideoData() {
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
        videoCanvas.width = video.videoWidth;
        videoCanvas.height = video.videoHeight;
        videoCtx.drawImage(video, 0, 0, videoCanvas.width, videoCanvas.height);
        videoData = videoCtx.getImageData(0, 0, videoCanvas.width, videoCanvas.height);
    }
}

// アニメーションループ
function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // カメラデータを更新
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
        updateVideoData();
    }
    
    // グリッドを更新・描画
    grid.forEach(cell => {
        cell.update();
        cell.draw();
    });
    
    // グリッドの罫線を描画
    drawGridLines();
    
    requestAnimationFrame(animate);
}

// グリッドの罫線を描画
function drawGridLines() {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)'; // 半透明の黒い罫線
    ctx.lineWidth = gridConfig.borderWidth;
    
    const cellSize = gridConfig.cellSize;
    const cols = Math.ceil(canvas.width / cellSize);
    const rows = Math.ceil(canvas.height / cellSize);
    
    // 縦線
    for (let col = 0; col <= cols; col++) {
        const x = col * cellSize;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    
    // 横線
    for (let row = 0; row <= rows; row++) {
        const y = row * cellSize;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }
}

// カメラAPIのサポートチェック
function checkCameraSupport() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert('このブラウザはカメラAPIをサポートしていません。\nChrome、Firefox、Safari、Edgeなどのモダンブラウザをご使用ください。');
        return false;
    }
    return true;
}

// カメラ開始
startBtn.addEventListener('click', async () => {
    if (!checkCameraSupport()) {
        return;
    }
    
    try {
        startBtn.disabled = true;
        startBtn.textContent = 'カメラを起動中...';
        
        // カメラ設定を試行（複数の設定を試す）
        let stream = null;
        const constraints = [
            {
                video: { 
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                    facingMode: 'user'
                }
            },
            {
                video: { 
                    facingMode: 'user'
                }
            },
            {
                video: true
            }
        ];
        
        let lastError = null;
        for (const constraint of constraints) {
            try {
                stream = await navigator.mediaDevices.getUserMedia(constraint);
                break;
            } catch (err) {
                lastError = err;
                console.log('カメラ設定の試行に失敗:', constraint, err);
            }
        }
        
        if (!stream) {
            throw lastError || new Error('カメラへのアクセスに失敗しました');
        }
        
        video.srcObject = stream;
        
        // ビデオが読み込まれたことを確認
        video.addEventListener('loadedmetadata', () => {
            console.log('カメラが正常に起動しました');
            console.log('ビデオサイズ:', video.videoWidth, 'x', video.videoHeight);
            startBtn.textContent = 'カメラを開始';
        }, { once: true });
        
        // エラーハンドリング
        video.addEventListener('error', (e) => {
            console.error('ビデオエラー:', e);
            alert('カメラの映像を読み込めませんでした。');
            startBtn.disabled = false;
            startBtn.textContent = 'カメラを開始';
        });
        
        stopBtn.disabled = false;
        
    } catch (err) {
        console.error('カメラへのアクセスに失敗しました:', err);
        startBtn.disabled = false;
        startBtn.textContent = 'カメラを開始';
        
        let errorMessage = 'カメラへのアクセスに失敗しました。\n\n';
        
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
            errorMessage += 'カメラへのアクセスが拒否されました。\nブラウザの設定でカメラの許可を確認してください。';
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
            errorMessage += 'カメラが見つかりませんでした。\nカメラが接続されているか確認してください。';
        } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
            errorMessage += 'カメラが他のアプリケーションで使用中の可能性があります。\n他のアプリを閉じてから再度お試しください。';
        } else {
            errorMessage += `エラー: ${err.message}\n\nブラウザのコンソールで詳細を確認してください。`;
        }
        
        alert(errorMessage);
    }
});

// カメラ停止
stopBtn.addEventListener('click', () => {
    const stream = video.srcObject;
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        video.srcObject = null;
        videoData = null;
        startBtn.disabled = false;
        stopBtn.disabled = true;
    }
});

// ページ読み込み時の初期化
window.addEventListener('DOMContentLoaded', () => {
    // HTTPSチェック（localhostはOK）
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
        console.warn('カメラAPIを使用するにはHTTPS接続が必要です。');
        const warning = document.createElement('div');
        warning.style.cssText = 'position: fixed; top: 10px; left: 50%; transform: translateX(-50%); background: rgba(255, 200, 0, 0.9); color: #000; padding: 15px 20px; border-radius: 5px; z-index: 1000; font-size: 14px; max-width: 90%; text-align: center;';
        warning.textContent = '⚠️ カメラを使用するにはHTTPS接続が必要です。localhostまたはHTTPSでアクセスしてください。';
        document.body.appendChild(warning);
        setTimeout(() => warning.remove(), 5000);
    }
    
    // カメラAPIのサポートチェック
    if (!checkCameraSupport()) {
        startBtn.disabled = true;
        startBtn.textContent = 'カメラ未対応';
    }
});

// アニメーション開始
animate();
