const express = require('express');
const router = express.Router();
const { getDb } = require('../db/init');

// Get all projects for current user
router.get('/', (req, res) => {
    try {
        const db = getDb();
        const projects = db.prepare(`
      SELECT p.*, 
        (SELECT COUNT(*) FROM photos WHERE project_id = p.id) as photo_count,
        (SELECT COUNT(*) FROM blueprints WHERE project_id = p.id) as blueprint_count,
        (SELECT COUNT(*) FROM notes WHERE project_id = p.id) as note_count,
        (SELECT COUNT(*) FROM matchings WHERE project_id = p.id) as matching_count
      FROM projects p 
      WHERE p.user_id = ? 
      ORDER BY p.updated_at DESC
    `).all(req.session.userId);
        res.json({ projects });
    } catch (err) {
        console.error('Get projects error:', err);
        res.status(500).json({ error: '프로젝트 목록을 불러올 수 없습니다.' });
    }
});

// Get single project
router.get('/:id', (req, res) => {
    try {
        const db = getDb();
        const project = db.prepare(`
      SELECT p.*,
        (SELECT COUNT(*) FROM photos WHERE project_id = p.id) as photo_count,
        (SELECT COUNT(*) FROM blueprints WHERE project_id = p.id) as blueprint_count,
        (SELECT COUNT(*) FROM notes WHERE project_id = p.id) as note_count,
        (SELECT COUNT(*) FROM matchings WHERE project_id = p.id) as matching_count
      FROM projects p 
      WHERE p.id = ? AND p.user_id = ?
    `).get(req.params.id, req.session.userId);
        if (!project) {
            return res.status(404).json({ error: '프로젝트를 찾을 수 없습니다.' });
        }
        res.json({ project });
    } catch (err) {
        console.error('Get project error:', err);
        res.status(500).json({ error: '프로젝트를 불러올 수 없습니다.' });
    }
});

// Create project
router.post('/', (req, res) => {
    try {
        const { name, description, address } = req.body;
        if (!name) {
            return res.status(400).json({ error: '프로젝트 이름을 입력해주세요.' });
        }
        const db = getDb();
        const result = db.prepare('INSERT INTO projects (user_id, name, description, address) VALUES (?, ?, ?, ?)').run(
            req.session.userId, name, description || '', address || ''
        );
        const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(result.lastInsertRowid);
        res.json({ success: true, project });
    } catch (err) {
        console.error('Create project error:', err);
        res.status(500).json({ error: '프로젝트를 생성할 수 없습니다.' });
    }
});

// Update project
router.put('/:id', (req, res) => {
    try {
        const { name, description, address } = req.body;
        const db = getDb();
        const existing = db.prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?').get(req.params.id, req.session.userId);
        if (!existing) {
            return res.status(404).json({ error: '프로젝트를 찾을 수 없습니다.' });
        }
        db.prepare('UPDATE projects SET name = ?, description = ?, address = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
            name || existing.name, description !== undefined ? description : existing.description, address !== undefined ? address : existing.address, req.params.id
        );
        const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
        res.json({ success: true, project });
    } catch (err) {
        console.error('Update project error:', err);
        res.status(500).json({ error: '프로젝트를 수정할 수 없습니다.' });
    }
});

// Delete project
router.delete('/:id', (req, res) => {
    try {
        const db = getDb();
        const existing = db.prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?').get(req.params.id, req.session.userId);
        if (!existing) {
            return res.status(404).json({ error: '프로젝트를 찾을 수 없습니다.' });
        }
        db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
        res.json({ success: true });
    } catch (err) {
        console.error('Delete project error:', err);
        res.status(500).json({ error: '프로젝트를 삭제할 수 없습니다.' });
    }
});

module.exports = router;
