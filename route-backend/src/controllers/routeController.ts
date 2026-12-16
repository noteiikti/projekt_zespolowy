import { Request, Response } from 'express';
import { PrismaClient, Prisma } from '@prisma/client';
import { optimizeRoute, Point } from '../services/routeOptimizer';

const prisma = new PrismaClient();

function parseWaypoints(pathData: string | null): unknown[] {
  if (!pathData) return [];
  try {
    const parsed = JSON.parse(pathData);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function resolveAuthorName(user?: { name?: string | null; email?: string | null } | null): string {
  if (user?.name && user.name.trim().length > 0) {
    return user.name.trim();
  }
  if (user?.email && user.email !== 'brak@email.com' && user.email.includes('@')) {
    return user.email.split('@')[0];
  }
  return 'Użytkownik';
}

export async function calculateRouteHandler(req: Request, res: Response) {
  try {
    const points: Point[] = req.body.points;

    if (!points || points.length === 0) {
      return res.status(400).json({ error: 'Lista punktów jest pusta' });
    }

    const sortedRoute = optimizeRoute(points);

    return res.json({
      success: true,
      route: sortedRoute,
    });
  } catch (error) {
    console.error('Błąd podczas obliczania trasy:', error);
    return res.status(500).json({ error: 'Wewnętrzny błąd serwera' });
  }
}

export async function saveRouteHandler(req: Request, res: Response) {
  try {
    const {
      points,
      userId,
      email = 'brak@email.com',
      userName,
      name,
      description,
      isPublic,
    } = req.body;

    const routeName =
      typeof name === 'string' && name.trim().length > 0
        ? name.trim()
        : 'Moja trasa po Łodzi';

    const routeDescription =
      typeof description === 'string' && description.trim().length > 0
        ? description.trim()
        : null;

    const routeIsPublic = Boolean(isPublic);
    const trimmedUserName =
      typeof userName === 'string' && userName.trim().length > 0 ? userName.trim() : null;

    if (!Array.isArray(points) || points.length === 0 || !userId) {
      return res.status(400).json({ error: 'Brak punktów trasy lub ID użytkownika' });
    }

    let dbUser = await prisma.user.findUnique({
      where: { googleId: userId },
    });

    if (!dbUser) {
      dbUser = await prisma.user.create({
        data: {
          googleId: userId,
          email,
          name: trimmedUserName,
        },
      });
    } else if (trimmedUserName && dbUser.name !== trimmedUserName) {
      dbUser = await prisma.user.update({
        where: { id: dbUser.id },
        data: { name: trimmedUserName },
      });
    }

    const newRoute = await prisma.route.create({
      data: {
        name: routeName,
        description: routeDescription,
        isPublic: routeIsPublic,
        pathData: JSON.stringify(points),
        userId: dbUser.id,
      },
    });

    return res.json({
      success: true,
      id: newRoute.id,
      route: {
        id: newRoute.id,
        name: newRoute.name,
        description: newRoute.description,
        isPublic: newRoute.isPublic,
        createdAt: newRoute.createdAt,
        userId: newRoute.userId,
        authorName: resolveAuthorName(dbUser),
        waypoints: points,
        pointsCount: points.length,
      },
    });
  } catch (error) {
    console.error('Błąd zapisu trasy:', error);
    return res.status(500).json({ error: 'Wewnętrzny błąd serwera' });
  }
}

export async function getUserRoutesHandler(req: Request, res: Response) {
  try {
    const { googleId } = req.params;

    if (!googleId) {
      return res.status(400).json({ error: 'Brak identyfikatora użytkownika' });
    }

    const dbUser = await prisma.user.findUnique({
      where: { googleId },
    });

    if (!dbUser) {
      return res.json({ success: true, routes: [] });
    }

    const routes = await prisma.route.findMany({
      where: { userId: dbUser.id },
      orderBy: { createdAt: 'desc' },
    });

    const formattedRoutes = routes.map((route) => {
      const waypoints = parseWaypoints(route.pathData);
      return {
        id: route.id,
        name: route.name,
        description: route.description,
        isPublic: route.isPublic,
        createdAt: route.createdAt,
        userId: route.userId,
        waypoints,
        pointsCount: waypoints.length,
      };
    });

    return res.json({ success: true, routes: formattedRoutes });
  } catch (error) {
    console.error('Błąd pobierania tras użytkownika:', error);
    return res.status(500).json({ error: 'Wewnętrzny błąd serwera' });
  }
}

export async function getPublicRoutesHandler(req: Request, res: Response) {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : undefined;

    const where: Prisma.RouteWhereInput = {
      isPublic: true,
    };

    if (q) {
      where.name = { contains: q, mode: 'insensitive' };
    }

    const routes = await prisma.route.findMany({
      where,
      include: {
        user: {
          select: {
            name: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formattedRoutes = routes.map((route) => {
      const waypoints = parseWaypoints(route.pathData);
      return {
        id: route.id,
        name: route.name,
        description: route.description,
        isPublic: route.isPublic,
        createdAt: route.createdAt,
        authorName: resolveAuthorName(route.user),
        waypoints,
        pointsCount: waypoints.length,
      };
    });

    return res.json({ success: true, routes: formattedRoutes });
  } catch (error) {
    console.error('Błąd pobierania publicznych tras:', error);
    return res.status(500).json({ error: 'Wewnętrzny błąd serwera' });
  }
}

export async function updateRouteVisibilityHandler(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const { isPublic, userId } = req.body;

    const existing = await prisma.route.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Nie znaleziono trasy' });
    }

    if (userId && existing.user.googleId !== userId) {
      return res.status(403).json({ error: 'Brak uprawnień do edycji tej trasy' });
    }

    const nextIsPublic = typeof isPublic === 'boolean' ? isPublic : !existing.isPublic;

    const updated = await prisma.route.update({
      where: { id },
      data: { isPublic: nextIsPublic },
    });

    return res.json({
      success: true,
      isPublic: updated.isPublic,
    });
  } catch (error) {
    console.error('Błąd zmiany widoczności trasy:', error);
    return res.status(500).json({ error: 'Wewnętrzny błąd serwera' });
  }
}

export async function deleteRouteHandler(req: Request, res: Response) {
  try {
    const { id } = req.params;

    const existing = await prisma.route.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Nie znaleziono trasy' });
    }

    await prisma.route.delete({
      where: { id },
    });

    return res.json({ success: true });
  } catch (error) {
    console.error('Błąd usuwania trasy:', error);
    return res.status(500).json({ error: 'Wewnętrzny błąd serwera' });
  }
}

export async function getRouteHandler(req: Request, res: Response) {
  try {
    const { id } = req.params;

    const route = await prisma.route.findUnique({
      where: { id },
    });

    if (!route) {
      return res.status(404).json({ error: 'Nie znaleziono trasy' });
    }

    const parsedPoints = parseWaypoints(route.pathData);

    return res.json({ success: true, route: { ...route, waypoints: parsedPoints } });
  } catch (error) {
    console.error('Błąd wczytywania trasy:', error);
    return res.status(500).json({ error: 'Wewnętrzny błąd serwera' });
  }
}

export async function getPlacesHandler(req: Request, res: Response) {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : undefined;

    const where: Prisma.PlaceWhereInput = {};

    if (category && category !== 'all') {
      where.category = category;
    }

    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { address: { contains: q, mode: 'insensitive' } },
        { tags: { contains: q, mode: 'insensitive' } },
      ];
    }

    const places = await prisma.place.findMany({
      where,
      orderBy: { name: 'asc' },
    });

    return res.json({
      success: true,
      places,
    });
  } catch (error) {
    console.error('Błąd pobierania miejsc:', error);
    return res.status(500).json({ error: 'Wewnętrzny błąd serwera' });
  }
}
