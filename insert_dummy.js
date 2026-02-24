const bcrypt = require('bcryptjs');
const { getDbPromise, getDb, saveDb } = require('./db/init');

async function insertDummyData() {
    await getDbPromise();
    const db = getDb();

    // 1. Check if user exists, else create
    const username = 'rjsgml510';
    const email = 'rjsgml510@example.com';
    const password = 'password123'; // simple password

    let user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    let userId;

    if (!user) {
        console.log('User not found, creating user...');
        const hashedPassword = await bcrypt.hash(password, 10);
        const result = db.prepare('INSERT INTO users (username, email, password) VALUES (?, ?, ?)').run(username, email, hashedPassword);
        userId = result.lastInsertRowid;
        console.log(`Created user ${username} with ID ${userId}`);
    } else {
        userId = user.id;
        console.log(`User ${username} already exists with ID ${userId}`);
    }

    // 2. Insert dummy projects
    console.log('Inserting dummy projects...');
    const proj1 = db.prepare('INSERT INTO projects (user_id, name, description, address) VALUES (?, ?, ?, ?)').run(
        userId, '서울 강남구 아파트 리모델링', '전체 리모델링 프로젝트 (거실, 주방, 안방 확장)', '서울특별시 강남구 테헤란로 123'
    );
    const proj1Id = proj1.lastInsertRowid;

    const proj2 = db.prepare('INSERT INTO projects (user_id, name, description, address) VALUES (?, ?, ?, ?)').run(
        userId, '판교 단독주택 인테리어', '1층 거실 및 주방 중심 디자인 변경', '경기도 성남시 분당구 판교역로 456'
    );
    const proj2Id = proj2.lastInsertRowid;

    // 3. Insert some notes
    console.log('Inserting dummy notes...');
    db.prepare('INSERT INTO notes (project_id, title, content) VALUES (?, ?, ?)').run(
        proj1Id, '고객 미팅 기록', '거실은 화이트 톤으로, 바닥은 우드톤 강마루로 원하심.'
    );
    db.prepare('INSERT INTO notes (project_id, title, content) VALUES (?, ?, ?)').run(
        proj1Id, '자재 리스트', '타일: 윤현상재 600각 무광\n조명: 다운라이트 3인치 주백색'
    );
    db.prepare('INSERT INTO notes (project_id, title, content) VALUES (?, ?, ?)').run(
        proj2Id, '주방 변경안', '아일랜드 식탁 위치 조정 필요. 싱크볼 백조사각볼로 변경 예정.'
    );

    // 4. Insert dummy drawings
    console.log('Inserting dummy drawings...');
    db.prepare('INSERT INTO drawings (project_id, title, data) VALUES (?, ?, ?)').run(
        proj1Id, '거실 구조도 스케치', '{"lines":[]}' // Empty drawing data just for representation
    );

    // Save
    saveDb();
    console.log('Dummy data insertion complete!');
}

insertDummyData().catch(err => {
    console.error('Error inserting dummy data:', err);
});
