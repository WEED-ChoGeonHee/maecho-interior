const fs = require('fs');
const path = require('path');
const { getDbPromise, getDb, saveDb } = require('./db/init');

const dummyGifB64 = "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const dummyBuffer = Buffer.from(dummyGifB64, 'base64');

async function insertMoreDummyData() {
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

    // 2. Get the first project
    let project = db.prepare('SELECT * FROM projects WHERE user_id = ? LIMIT 1').get(userId);
    let projectId;
    if (!project) {
        console.log('Project not found, creating one...');
        const p = db.prepare('INSERT INTO projects (user_id, name, description, address) VALUES (?, ?, ?, ?)').run(
            userId, '테스트용 아파트 건설', '사진과 도면을 확인하기 위한 종합 프로젝트', '서울시 어딘가'
        );
        projectId = p.lastInsertRowid;
    } else {
        projectId = project.id;
    }

    // 3. Create dummy files
    const photoFilename = 'dummy_photo_' + Date.now() + '.jpg';
    const bpFilename = 'dummy_bp_' + Date.now() + '.jpg';

    if (!fs.existsSync(path.join(__dirname, 'uploads', 'photos'))) {
        fs.mkdirSync(path.join(__dirname, 'uploads', 'photos'), { recursive: true });
    }
    if (!fs.existsSync(path.join(__dirname, 'uploads', 'blueprints'))) {
        fs.mkdirSync(path.join(__dirname, 'uploads', 'blueprints'), { recursive: true });
    }

    fs.writeFileSync(path.join(__dirname, 'uploads', 'photos', photoFilename), dummyBuffer);
    fs.writeFileSync(path.join(__dirname, 'uploads', 'blueprints', bpFilename), dummyBuffer);

    // 4. Insert photo
    console.log('Inserting dummy photo...');
    const photo = db.prepare(`
        INSERT INTO photos (
            project_id, filename, original_name, file_path, file_size, 
            width, height, taken_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        projectId, photoFilename, '테스트_현장사진.jpg', '/uploads/photos/' + photoFilename, dummyBuffer.length,
        1, 1, new Date().toISOString()
    );
    const photoId = photo.lastInsertRowid;

    // 5. Insert blueprint
    console.log('Inserting dummy blueprint...');
    const bp = db.prepare(`
        INSERT INTO blueprints (
            project_id, filename, original_name, file_path, file_size, 
            scale, description
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
        projectId, bpFilename, '테스트_평면도.jpg', '/uploads/blueprints/' + bpFilename, dummyBuffer.length,
        '1:100', '1층 메인 평면도'
    );
    const blueprintId = bp.lastInsertRowid;

    // 6. Insert matching
    console.log('Inserting matching...');
    const markersStr = JSON.stringify([
        { x: 50, y: 50, label: "콘센트 위치" },
        { x: 100, y: 150, label: "배관" }
    ]);
    db.prepare(`
        INSERT INTO matchings (
            project_id, photo_id, blueprint_id, description, markers
        ) VALUES (?, ?, ?, ?, ?)
    `).run(
        projectId, photoId, blueprintId, '현장 사진과 1층 평면도 매칭 데이터', markersStr
    );

    // 7. Insert drawing
    console.log('Inserting dummy drawing...');
    const drawingData = JSON.stringify({
        version: "5.3.0",
        objects: [
            {
                type: "rect",
                version: "5.3.0",
                originX: "left",
                originY: "top",
                left: 100,
                top: 100,
                width: 200,
                height: 150,
                fill: "rgba(255,0,0,0.5)",
                stroke: null,
                strokeWidth: 1
            },
            {
                type: "i-text",
                version: "5.3.0",
                originX: "left",
                originY: "top",
                left: 150,
                top: 150,
                text: "테스트 메모",
                fontSize: 20,
                fill: "blue"
            }
        ]
    });
    db.prepare(`
        INSERT INTO drawings (
            project_id, title, data
        ) VALUES (?, ?, ?)
    `).run(
        projectId, '현장 아이디어 스케치', drawingData
    );

    // 8. Insert more notes
    console.log('Inserting more notes...');
    db.prepare('INSERT INTO notes (project_id, title, content) VALUES (?, ?, ?)').run(
        projectId, '종합 점검 기록', '이 프로젝트는 도면, 사진, 스케치, 매칭을 모두 포함하고 있습니다.'
    );

    // Save
    saveDb();
    console.log('Completed inserting more comprehensive dummy data!');
}

insertMoreDummyData().catch(err => {
    console.error('Error:', err);
});
