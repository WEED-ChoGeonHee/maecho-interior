const express = require('express');
const router = express.Router();
const { getDb } = require('../db/init');

// Get matchings for a project
router.get('/project/:projectId', (req, res) => {
    try {
        const db = getDb();
        const project = db.prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?').get(req.params.projectId, req.session.userId);
        if (!project) return res.status(404).json({ error: '프로젝트를 찾을 수 없습니다.' });

        const matchings = db.prepare(`
      SELECT m.*, 
        p.original_name as photo_name, p.file_path as photo_path, p.width_cm, p.height_cm,
        b.original_name as blueprint_name, b.file_path as blueprint_path
      FROM matchings m
      JOIN photos p ON m.photo_id = p.id
      JOIN blueprints b ON m.blueprint_id = b.id
      WHERE m.project_id = ?
      ORDER BY m.created_at DESC
    `).all(req.params.projectId);
        res.json({ matchings });
    } catch (err) {
        console.error('Get matchings error:', err);
        res.status(500).json({ error: '매칭 목록을 불러올 수 없습니다.' });
    }
});

// Create matching
router.post('/', (req, res) => {
    try {
        const { project_id, photo_id, blueprint_id, description, markers } = req.body;
        if (!project_id || !photo_id || !blueprint_id) {
            return res.status(400).json({ error: '사진과 도면을 선택해주세요.' });
        }

        const db = getDb();
        const project = db.prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?').get(project_id, req.session.userId);
        if (!project) return res.status(404).json({ error: '프로젝트를 찾을 수 없습니다.' });

        // Check if matching already exists
        const existing = db.prepare('SELECT * FROM matchings WHERE photo_id = ? AND blueprint_id = ?').get(photo_id, blueprint_id);
        if (existing) {
            return res.status(400).json({ error: '이미 매칭된 조합입니다.' });
        }

        const result = db.prepare('INSERT INTO matchings (project_id, photo_id, blueprint_id, description, markers) VALUES (?, ?, ?, ?, ?)').run(
            project_id, photo_id, blueprint_id, description || '', markers ? JSON.stringify(markers) : null
        );

        const matching = db.prepare(`
      SELECT m.*, 
        p.original_name as photo_name, p.file_path as photo_path,
        b.original_name as blueprint_name, b.file_path as blueprint_path
      FROM matchings m
      JOIN photos p ON m.photo_id = p.id
      JOIN blueprints b ON m.blueprint_id = b.id
      WHERE m.id = ?
    `).get(result.lastInsertRowid);

        db.prepare('UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(project_id);

        res.json({ success: true, matching });
    } catch (err) {
        console.error('Create matching error:', err);
        res.status(500).json({ error: '매칭을 생성할 수 없습니다.' });
    }
});

// Delete matching
router.delete('/:id', (req, res) => {
    try {
        const db = getDb();
        const matching = db.prepare(`
      SELECT m.* FROM matchings m
      JOIN projects p ON m.project_id = p.id
      WHERE m.id = ? AND p.user_id = ?
    `).get(req.params.id, req.session.userId);
        if (!matching) return res.status(404).json({ error: '매칭을 찾을 수 없습니다.' });

        db.prepare('DELETE FROM matchings WHERE id = ?').run(req.params.id);
        res.json({ success: true });
    } catch (err) {
        console.error('Delete matching error:', err);
        res.status(500).json({ error: '매칭을 삭제할 수 없습니다.' });
    }
});

module.exports = router;
