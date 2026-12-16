import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 8000;

// Clean URL routes - BEFORE static middleware
const routes = [
  '/login',
  '/signup',
  '/dashboard',
  '/profile',
  '/video-chat',
  '/verification',
  '/forgot-password',
  '/privacy',
  '/terms',
  '/guidelines'
];

routes.forEach(route => {
  app.get(route, (req, res) => {
    res.sendFile(path.join(__dirname, 'dist', `${route}.html`));
  });
});

// Admin routes
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'admin', 'index.html'));
});

app.get('/admin/*', (req, res) => {
  const filename = req.params[0] + '.html';
  const filepath = path.join(__dirname, 'dist', 'admin', filename);
  res.sendFile(filepath, (err) => {
    if (err) {
      res.status(404).sendFile(path.join(__dirname, 'dist', '404.html'));
    }
  });
});

// Serve static files from dist (for assets, CSS, JS, images)
app.use(express.static(path.join(__dirname, 'dist')));

// Legacy .html redirects
app.get('/*.html', (req, res) => {
  const cleanUrl = req.path.replace('.html', '');
  res.redirect(301, cleanUrl);
});

// 404 handler
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'dist', '404.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Clean URLs enabled - visit /video-chat instead of /video-chat.html`);
});
