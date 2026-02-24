const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { getDb } = require('../db/init');

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dir = path.join(__dirname, '..', 'uploads', 'blueprints');
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 50 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowed = /jpeg|jpg|png|gif|bmp|webp|tiff|pdf/;
        const ext = allowed.test(path.extname(file.originalname).toLowerCase());
        if (ext) cb(null, true);
        else cb(new Error('이미지 또는 PDF 파일만 업로드 가능합니다.'));
    }
});

// Get blueprints for a project
router.get('/project/:projectId', (req, res) => {
    try {
        const db = getDb();
        const project = db.prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?').get(req.params.projectId, req.session.userId);
        if (!project) return res.status(404).json({ error: '프로젝트를 찾을 수 없습니다.' });

        const blueprints = db.prepare('SELECT * FROM blueprints WHERE project_id = ? ORDER BY created_at DESC').all(req.params.projectId);
        res.json({ blueprints });
    } catch (err) {
        console.error('Get blueprints error:', err);
        res.status(500).json({ error: '도면을 불러올 수 없습니다.' });
    }
});

// Upload blueprint(s)
router.post('/project/:projectId', upload.array('blueprints', 20), (req, res) => {
    try {
        const db = getDb();
        const project = db.prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?').get(req.params.projectId, req.session.userId);
        if (!project) return res.status(404).json({ error: '프로젝트를 찾을 수 없습니다.' });

        const blueprints = [];
        const insertStmt = db.prepare('INSERT INTO blueprints (project_id, filename, original_name, file_path, file_size, scale, description) VALUES (?, ?, ?, ?, ?, ?, ?)');

        for (const file of req.files) {
            const result = insertStmt.run(
                req.params.projectId, file.filename, file.originalname,
                '/uploads/blueprints/' + file.filename, file.size,
                req.body.scale || '', req.body.description || ''
            );
            const bp = db.prepare('SELECT * FROM blueprints WHERE id = ?').get(result.lastInsertRowid);
            blueprints.push(bp);
        }

        db.prepare('UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(req.params.projectId);

        res.json({ success: true, blueprints });
    } catch (err) {
        console.error('Upload blueprint error:', err);
        res.status(500).json({ error: '도면 업로드에 실패했습니다.' });
    }
});

// Delete blueprint
router.delete('/:id', (req, res) => {
    try {
        const db = getDb();
        const bp = db.prepare(`
      SELECT b.* FROM blueprints b 
      JOIN projects p ON b.project_id = p.id 
      WHERE b.id = ? AND p.user_id = ?
    `).get(req.params.id, req.session.userId);
        if (!bp) return res.status(404).json({ error: '도면을 찾을 수 없습니다.' });

        const filePath = path.join(__dirname, '..', bp.file_path);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

        db.prepare('DELETE FROM blueprints WHERE id = ?').run(req.params.id);
        res.json({ success: true });
    } catch (err) {
        console.error('Delete blueprint error:', err);
        res.status(500).json({ error: '도면을 삭제할 수 없습니다.' });
    }
});

module.exports = router;
