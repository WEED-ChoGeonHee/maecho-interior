const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { getDb } = require('../db/init');

// Configure multer for photo uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dir = path.join(__dirname, '..', 'uploads', 'photos');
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
        const allowed = /jpeg|jpg|png|gif|bmp|webp|tiff/;
        const ext = allowed.test(path.extname(file.originalname).toLowerCase());
        const mime = allowed.test(file.mimetype.split('/')[1]);
        if (ext || mime) cb(null, true);
        else cb(new Error('이미지 파일만 업로드 가능합니다.'));
    }
});

// Parse EXIF data from image buffer
function parseExif(filePath) {
    try {
        const ExifParser = require('exif-parser');
        const buffer = fs.readFileSync(filePath);
        const parser = ExifParser.create(buffer);
        const result = parser.parse();
        const tags = result.tags || {};
        const imageSize = result.imageSize || {};

        // Calculate cm from pixels using DPI
        const dpi = tags.XResolution || 72;
        const widthCm = imageSize.width ? ((imageSize.width / dpi) * 2.54).toFixed(2) : null;
        const heightCm = imageSize.height ? ((imageSize.height / dpi) * 2.54).toFixed(2) : null;

        return {
            width: imageSize.width || null,
            height: imageSize.height || null,
            width_cm: widthCm ? parseFloat(widthCm) : null,
            height_cm: heightCm ? parseFloat(heightCm) : null,
            orientation: tags.Orientation || null,
            focal_length: tags.FocalLength || null,
            camera_make: tags.Make || null,
            camera_model: tags.Model || null,
            gps_latitude: tags.GPSLatitude || null,
            gps_longitude: tags.GPSLongitude || null,
            taken_at: tags.DateTimeOriginal ? new Date(tags.DateTimeOriginal * 1000).toISOString() : null,
            exif_data: JSON.stringify(tags)
        };
    } catch (err) {
        console.log('EXIF parsing failed (non-JPEG or no EXIF):', err.message);
        return {
            width: null, height: null, width_cm: null, height_cm: null,
            orientation: null, focal_length: null, camera_make: null,
            camera_model: null, gps_latitude: null, gps_longitude: null,
            taken_at: null, exif_data: null
        };
    }
}

// Get photos for a project
router.get('/project/:projectId', (req, res) => {
    try {
        const db = getDb();
        // Verify project belongs to user
        const project = db.prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?').get(req.params.projectId, req.session.userId);
        if (!project) return res.status(404).json({ error: '프로젝트를 찾을 수 없습니다.' });

        const photos = db.prepare('SELECT * FROM photos WHERE project_id = ? ORDER BY created_at DESC').all(req.params.projectId);
        res.json({ photos });
    } catch (err) {
        console.error('Get photos error:', err);
        res.status(500).json({ error: '사진을 불러올 수 없습니다.' });
    }
});

// Upload photo(s)
router.post('/project/:projectId', upload.array('photos', 20), (req, res) => {
    try {
        const db = getDb();
        const project = db.prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?').get(req.params.projectId, req.session.userId);
        if (!project) return res.status(404).json({ error: '프로젝트를 찾을 수 없습니다.' });

        const room = req.body.room || null;

        const photos = [];
        const insertStmt = db.prepare(`
      INSERT INTO photos (project_id, room, filename, original_name, file_path, file_size, width, height, width_cm, height_cm, orientation, focal_length, camera_make, camera_model, gps_latitude, gps_longitude, taken_at, exif_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

        for (const file of req.files) {
            const exif = parseExif(file.path);
            const result = insertStmt.run(
                req.params.projectId, room, file.filename, file.originalname,
                '/uploads/photos/' + file.filename, file.size,
                exif.width, exif.height, exif.width_cm, exif.height_cm,
                exif.orientation, exif.focal_length, exif.camera_make,
                exif.camera_model, exif.gps_latitude, exif.gps_longitude,
                exif.taken_at, exif.exif_data
            );
            const photo = db.prepare('SELECT * FROM photos WHERE id = ?').get(result.lastInsertRowid);
            photos.push(photo);
        }

        // Update project timestamp
        db.prepare('UPDATE projects SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(req.params.projectId);

        res.json({ success: true, photos });
    } catch (err) {
        console.error('Upload photo error:', err);
        res.status(500).json({ error: '사진 업로드에 실패했습니다.' });
    }
});

// Delete photo
router.delete('/:id', (req, res) => {
    try {
        const db = getDb();
        const photo = db.prepare(`
      SELECT p.* FROM photos p 
      JOIN projects pr ON p.project_id = pr.id 
      WHERE p.id = ? AND pr.user_id = ?
    `).get(req.params.id, req.session.userId);
        if (!photo) return res.status(404).json({ error: '사진을 찾을 수 없습니다.' });

        // Delete file
        const filePath = path.join(__dirname, '..', photo.file_path);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

        db.prepare('DELETE FROM photos WHERE id = ?').run(req.params.id);
        res.json({ success: true });
    } catch (err) {
        console.error('Delete photo error:', err);
        res.status(500).json({ error: '사진을 삭제할 수 없습니다.' });
    }
});

module.exports = router;
