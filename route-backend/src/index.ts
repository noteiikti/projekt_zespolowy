import express from 'express';
import cors from 'cors';
import path from 'path';
import {
  calculateRouteHandler,
  saveRouteHandler,
  getRouteHandler,
  getUserRoutesHandler,
  getPublicRoutesHandler,
  updateRouteVisibilityHandler,
  deleteRouteHandler,
  getPlacesHandler,
} from './controllers/routeController';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use('/images', express.static(path.resolve(process.cwd(), 'public/images')));

app.post('/api/optimize-route', calculateRouteHandler);

app.post('/api/routes', saveRouteHandler);
app.get('/api/routes/public', getPublicRoutesHandler);
app.get('/api/routes/user/:googleId', getUserRoutesHandler);
app.get('/api/routes/:id', getRouteHandler);
app.patch('/api/routes/:id/visibility', updateRouteVisibilityHandler);
app.delete('/api/routes/:id', deleteRouteHandler);
app.get('/api/places', getPlacesHandler);

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
