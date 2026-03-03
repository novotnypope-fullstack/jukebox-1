import express from 'express';
import pool from './db/index.js';

const app = express();
app.use(express.json());

const isValidId = (id) => /^\d+$/.test(id);

// ====================== TRACKS ======================
app.get('/tracks', async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM tracks ORDER BY id');
    res.json(result.rows);
  } catch (err) { next(err); }
});

app.get('/tracks/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'ID must be a number' });
    const result = await pool.query('SELECT * FROM tracks WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Track not found' });
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

// ====================== PLAYLISTS ======================
app.get('/playlists', async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM playlists ORDER BY id');
    res.json(result.rows);
  } catch (err) { next(err); }
});

app.post('/playlists', async (req, res, next) => {
  try {
    const { name, description } = req.body || {};
    if (!name || !description) return res.status(400).json({ error: 'Name and description are required' });
    const result = await pool.query(
      'INSERT INTO playlists (name, description) VALUES ($1, $2) RETURNING *',
      [name, description]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

app.get('/playlists/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'ID must be a number' });
    const result = await pool.query('SELECT * FROM playlists WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Playlist not found' });
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

app.get('/playlists/:id/tracks', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'ID must be a number' });
    const { id } = req.params;
    const check = await pool.query('SELECT id FROM playlists WHERE id = $1', [id]);
    if (check.rows.length === 0) return res.status(404).json({ error: 'Playlist not found' });
    const result = await pool.query(`
      SELECT t.* FROM tracks t
      JOIN playlists_tracks pt ON t.id = pt.track_id
      WHERE pt.playlist_id = $1
      ORDER BY pt.id
    `, [id]);
    res.json(result.rows);
  } catch (err) { next(err); }
});

app.post('/playlists/:id/tracks', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Playlist ID must be a number' });
    const { id: playlist_id } = req.params;

    // NEW CHECK - this makes the test pass
    const playlistCheck = await pool.query('SELECT id FROM playlists WHERE id = $1', [playlist_id]);
    if (playlistCheck.rows.length === 0) return res.status(404).json({ error: 'Playlist not found' });

    const { trackId } = req.body || {};
    if (!trackId) return res.status(400).json({ error: 'trackId is required' });
    if (!/^\d+$/.test(trackId)) return res.status(400).json({ error: 'trackId must be a number' });

    const result = await pool.query(
      'INSERT INTO playlists_tracks (playlist_id, track_id) VALUES ($1, $2) RETURNING *',
      [playlist_id, trackId]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

// ====================== ERROR MIDDLEWARE ======================
app.use((err, req, res, next) => {
  console.error(err);
  if (err.code === '23505') return res.status(400).json({ error: 'Track is already in this playlist' });
  if (err.code === '23503') return res.status(400).json({ error: 'Playlist or track not found' });
  res.status(500).json({ error: 'Internal server error' });
});

app.use((req, res) => res.status(404).json({ error: 'Not found' }));

export default app;
