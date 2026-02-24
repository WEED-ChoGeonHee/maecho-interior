const fs = require('fs');
const path = require('path');
const { getDbPromise, getDb, saveDb } = require('./db/init');

async function insertRealImagesDummyData() {
    await getDbPromise();
    const db = getDb();

    // 1. Get user
    const username = 'rjsgml510';
    let user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    if (!user) {
        console.error('User not found. Please run the previous dummy script first.');
        return;
    }
    const userId = user.id;

    // 2. Get the project (or create one)
    let project = db.prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(userId);
    let projectId;
    if (!project) {
        projectId = db.prepare('INSERT INTO projects (user_id, name, description, address) VALUES (?, ?, ?, ?)').run(
            userId, '실제 이미지 매칭 테스트', '실제 사진과 도면 이미지를 사용한 테스트', '서울시 어딘가'
        ).lastInsertRowid;
    } else {
        projectId = project.id;
    }

    // Paths to real images
    const photoSource = 'E:\\이미지1.png';
    const bpSource = 'E:\\이미지2.png';

    if (!fs.existsSync(photoSource) || !fs.existsSync(bpSource)) {
        console.error('이미지 파일을 찾을 수 없습니다: E:\\이미지1.png 또는 E:\\이미지2.png');
        return;
    }

    // 3. Create destination files
    const photoDestName = 'real_photo_' + Date.now() + '.png';
    const bpDestName = 'real_bp_' + Date.now() + '.png';

    const photoDestPath = path.join(__dirname, 'uploads', 'photos', photoDestName);
    const bpDestPath = path.join(__dirname, 'uploads', 'blueprints', bpDestName);

    fs.copyFileSync(photoSource, photoDestPath);
    fs.copyFileSync(bpSource, bpDestPath);

    const photoStats = fs.statSync(photoDestPath);
    const bpStats = fs.statSync(bpDestPath);

    // 4. Insert photo
    console.log('Inserting real photo...');
    const photo = db.prepare(`
        INSERT INTO photos (
            project_id, filename, original_name, file_path, file_size, 
            width, height, taken_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        projectId, photoDestName, '이미지1.png', '/uploads/photos/' + photoDestName, photoStats.size,
        800, 600, new Date().toISOString() // Arbitrary width/height for now
    );
    const photoId = photo.lastInsertRowid;

    // 5. Insert blueprint
    console.log('Inserting real blueprint...');
    const bp = db.prepare(`
        INSERT INTO blueprints (
            project_id, filename, original_name, file_path, file_size, 
            scale, description
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
        projectId, bpDestName, '이미지2.png', '/uploads/blueprints/' + bpDestName, bpStats.size,
        '1:100', '실제 도면 이미지'
    );
    const blueprintId = bp.lastInsertRowid;

    // 6. Insert matching
    console.log('Inserting real matching...');
    const markersStr = JSON.stringify([
        { x: 150, y: 200, label: "하자 포인트 1" },
        { x: 300, y: 400, label: "수정 필요" }
    ]);
    db.prepare(`
        INSERT INTO matchings (
            project_id, photo_id, blueprint_id, description, markers
        ) VALUES (?, ?, ?, ?, ?)
    `).run(
        projectId, photoId, blueprintId, '실제 이미지 1과 2를 사용하여 매칭한 데이터입니다.', markersStr
    );

    // 7. Insert drawing
    console.log('Inserting dummy drawing on real blueprint...');
    const drawingData = JSON.stringify({
        version: "5.3.0",
        objects: [
            {
                type: "circle",
                version: "5.3.0",
                originX: "left",
                originY: "top",
                left: 200,
                top: 200,
                radius: 50,
                fill: "transparent",
                stroke: "blue",
                strokeWidth: 5
            },
            {
                type: "i-text",
                version: "5.3.0",
                originX: "left",
                originY: "top",
                left: 260,
                top: 250,
                text: "이곳을 확인하세요",
                fontSize: 24,
                fill: "red"
            }
        ],
        backgroundImage: {
            type: "image",
            src: '/uploads/blueprints/' + bpDestName
        }
    });

    db.prepare(`
        INSERT INTO drawings (
            project_id, title, data
        ) VALUES (?, ?, ?)
    `).run(
        projectId, '도면 위 수정사항 체크', drawingData
    );

    // Save
    saveDb();
    console.log('Successfully inserted dummy data with real images!');
}

insertRealImagesDummyData().catch(err => {
    console.error('Error inserting real images:', err);
});
