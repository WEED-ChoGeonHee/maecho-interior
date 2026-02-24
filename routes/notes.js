const express = require('express');
const router = express.Router();
const { getDb } = require('../db/init');

// Get notes for a project
router.get('/project/:projectId', (req, res) => {
    try {
        const db = getDb();
        const project = db.prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?').get(req.params.projectId, req.session.userId);
        if (!project) return res.status(404).json({ error: '프로젝트를 찾을 수 없습니다.' });

        const notes = db.prepare('SELECT * FROM notes WHERE project_id = ? ORDER BY updated_at DESC').all(req.params.projectId);
        res.json({ notes });
    } catch (err) {
        console.error('Get notes error:', err);
        res.status(500).json({ error: '메모를 불러올 수 없습니다.' });
    }
});

// Create note
router.post('/project/:projectId', (req, res) => {
    try {
        const { title, content } = req.body;
        if (!title) return res.status(400).json({ error: '제목을 입력해주세요.' });

        const db = getDb();
        const project = db.prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?').get(req.params.projectId, req.session.userId);
        if (!project) return res.status(404).json({ error: '프로젝트를 찾을 수 없습니다.' });

        const result = db.prepare('INSERT INTO notes (project_id, title, content) VALUES (?, ?, ?)').run(req.params.projectId, title, content || '');
        const note = db.prepare('SELECT * FROM notes WHERE id = ?').get(result.lastInsertRowid);

        db.prepare('UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(req.params.projectId);

        res.json({ success: true, note });
    } catch (err) {
        console.error('Create note error:', err);
        res.status(500).json({ error: '메모를 작성할 수 없습니다.' });
    }
});

// Update note
router.put('/:id', (req, res) => {
    try {
        const { title, content } = req.body;
        const db = getDb();
        const note = db.prepare(`
      SELECT n.* FROM notes n 
      JOIN projects p ON n.project_id = p.id 
      WHERE n.id = ? AND p.user_id = ?
    `).get(req.params.id, req.session.userId);
        if (!note) return res.status(404).json({ error: '메모를 찾을 수 없습니다.' });

        db.prepare('UPDATE notes SET title = ?, content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
            title || note.title, content !== undefined ? content : note.content, req.params.id
        );
        const updated = db.prepare('SELECT * FROM notes WHERE id = ?').get(req.params.id);
        res.json({ success: true, note: updated });
    } catch (err) {
        console.error('Update note error:', err);
        res.status(500).json({ error: '메모를 수정할 수 없습니다.' });
    }
});

// Delete note
router.delete('/:id', (req, res) => {
    try {
        const db = getDb();
        const note = db.prepare(`
      SELECT n.* FROM notes n 
      JOIN projects p ON n.project_id = p.id 
      WHERE n.id = ? AND p.user_id = ?
    `).get(req.params.id, req.session.userId);
        if (!note) return res.status(404).json({ error: '메모를 찾을 수 없습니다.' });

        db.prepare('DELETE FROM notes WHERE id = ?').run(req.params.id);
        res.json({ success: true });
    } catch (err) {
        console.error('Delete note error:', err);
        res.status(500).json({ error: '메모를 삭제할 수 없습니다.' });
    }
});

module.exports = router;
