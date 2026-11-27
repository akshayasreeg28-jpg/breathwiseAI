import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  deleteDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  CommunityProfile,
  CommunityReport,
  DailyRoutine,
  ImpactLog,
  UserProfile,
} from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  return signInWithPopup(auth, provider);
}

export async function signOutUser() {
  return signOut(auth);
}

export async function loadUserProfile(userId: string): Promise<UserProfile | null> {
  const path = `users/${userId}`;
  try {
    const snap = await getDoc(doc(db, 'users', userId));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  const path = `users/${profile.userId}`;
  try {
    const existingSnap = await getDoc(doc(db, 'users', profile.userId));
    const payload = {
      userId: profile.userId,
      displayName: (profile.displayName || 'Household Member').slice(0, 100),
      email: (profile.email || '').slice(0, 160),
      city: profile.city.slice(0, 100) || 'New Delhi',
      area: (profile.area || '').slice(0, 120),
      pinCode: (profile.pinCode || '').slice(0, 20),
      countryCode: (profile.countryCode || 'IN').slice(0, 10),
      lat: Number(profile.lat) || 28.6139,
      lon: Number(profile.lon) || 77.209,
      familyCount: Math.max(1, Math.min(30, Math.round(profile.familyCount || 1))),
      hasChildren: Boolean(profile.hasChildren),
      hasElderly: Boolean(profile.hasElderly),
      hasOutdoorWorkers: Boolean(profile.hasOutdoorWorkers),
      hasPets: Boolean(profile.hasPets),
      lifestyle: profile.lifestyle.slice(0, 60),
      primaryTransport: profile.primaryTransport.slice(0, 60),
      homeType: profile.homeType.slice(0, 60),
      hasVentilation: Boolean(profile.hasVentilation),
      hasAirPurifier: Boolean(profile.hasAirPurifier),
      hasIndoorPlants: Boolean(profile.hasIndoorPlants),
      preferences: profile.preferences.slice(0, 10),
      alertThreshold: Math.max(25, Math.min(500, Math.round(profile.alertThreshold || 150))),
      onboardingCompleted: Boolean(profile.onboardingCompleted),
      createdAt: existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', profile.userId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveRoutineToCloud(userId: string, routine: DailyRoutine): Promise<void> {
  const docId = routine.dateKey.replace(/[^a-zA-Z0-9_-]/g, '-');
  const path = `users/${userId}/routines/${docId}`;
  try {
    const ref = doc(db, 'users', userId, 'routines', docId);
    const existingSnap = await getDoc(ref);
    await setDoc(ref, {
      userId,
      dateKey: routine.dateKey.slice(0, 20),
      city: routine.city.slice(0, 100),
      aqiAtGeneration: Math.max(0, Math.min(1000, Math.round(routine.aqiAtGeneration || 0))),
      items: routine.items.slice(0, 25),
      createdAt: existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadRoutinesFromCloud(userId: string): Promise<DailyRoutine[]> {
  const path = `users/${userId}/routines`;
  try {
    const q = query(
      collection(db, 'users', userId, 'routines'),
      where('userId', '==', userId),
      orderBy('dateKey', 'desc'),
      limit(7)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<DailyRoutine, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveIndoorProgressToCloud(
  userId: string,
  completedActionIds: string[],
  roomSizeSqFt: number,
  filterLastChanged: string
): Promise<void> {
  const path = `users/${userId}/indoorLogs/default`;
  try {
    await setDoc(doc(db, 'users', userId, 'indoorLogs', 'default'), {
      userId,
      completedActionIds: completedActionIds.slice(0, 40),
      roomSizeSqFt: Math.max(10, Math.min(10000, Number(roomSizeSqFt) || 180)),
      filterLastChanged: filterLastChanged.slice(0, 30),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadIndoorProgressFromCloud(userId: string): Promise<{
  completedActionIds: string[];
  roomSizeSqFt: number;
  filterLastChanged: string;
} | null> {
  const path = `users/${userId}/indoorLogs/default`;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'indoorLogs', 'default'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      completedActionIds: Array.isArray(d.completedActionIds) ? d.completedActionIds : [],
      roomSizeSqFt: typeof d.roomSizeSqFt === 'number' ? d.roomSizeSqFt : 180,
      filterLastChanged: typeof d.filterLastChanged === 'string' ? d.filterLastChanged : '2026-09-15',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveImpactLogToCloud(userId: string, log: ImpactLog): Promise<void> {
  const cleanId = log.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `users/${userId}/impactLogs/${cleanId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'impactLogs', cleanId), {
      userId,
      actionType: log.actionType.slice(0, 80),
      category: log.category.slice(0, 40),
      title: log.title.slice(0, 140),
      distanceKm: typeof log.distanceKm === 'number' ? Math.max(0, Math.min(5000, log.distanceKm)) : 0,
      baselineMode: (log.baselineMode || '').slice(0, 60),
      chosenMode: (log.chosenMode || '').slice(0, 60),
      emissionFactorUsed: log.emissionFactorUsed.slice(0, 160),
      co2AvoidedKg: Math.max(0, Math.min(10000, Number(log.co2AvoidedKg) || 0)),
      pollutantsAvoidedG: Math.max(0, Math.min(100000, Number(log.pollutantsAvoidedG) || 0)),
      calculationMethod: log.calculationMethod.slice(0, 240),
      isEstimated: Boolean(log.isEstimated),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadImpactLogsFromCloud(userId: string): Promise<ImpactLog[]> {
  const path = `users/${userId}/impactLogs`;
  try {
    const q = query(
      collection(db, 'users', userId, 'impactLogs'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        actionType: data.actionType,
        category: data.category,
        title: data.title,
        distanceKm: data.distanceKm,
        baselineMode: data.baselineMode,
        chosenMode: data.chosenMode,
        emissionFactorUsed: data.emissionFactorUsed || '',
        co2AvoidedKg: data.co2AvoidedKg || 0,
        pollutantsAvoidedG: data.pollutantsAvoidedG || 0,
        calculationMethod: data.calculationMethod || '',
        isEstimated: Boolean(data.isEstimated),
        createdAtIso: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : new Date().toISOString(),
      } as ImpactLog;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertCommunityProfile(profile: CommunityProfile): Promise<void> {
  const path = `communityProfiles/${profile.userId}`;
  try {
    await setDoc(doc(db, 'communityProfiles', profile.userId), {
      userId: profile.userId,
      displayName: profile.displayName.slice(0, 80) || 'Community Member',
      city: profile.city.slice(0, 100) || 'New Delhi',
      badge: profile.badge.slice(0, 60) || 'Clean Air Contributor',
      sustainableActions: Math.max(0, Math.round(profile.sustainableActions)),
      lowEmissionJourneys: Math.max(0, Math.round(profile.lowEmissionJourneys)),
      co2AvoidedKg: Math.max(0, Number(profile.co2AvoidedKg.toFixed(2))),
      joinedChallenges: profile.joinedChallenges.slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCommunityLeaderboard(): Promise<CommunityProfile[]> {
  const path = 'communityProfiles';
  try {
    const q = query(
      collection(db, 'communityProfiles'),
      where('co2AvoidedKg', '>=', 0),
      orderBy('co2AvoidedKg', 'desc'),
      limit(15)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CommunityProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCommunityReport(report: CommunityReport): Promise<void> {
  const cleanId = report.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `communityReports/${cleanId}`;
  try {
    await setDoc(doc(db, 'communityReports', cleanId), {
      userId: report.userId,
      authorName: report.authorName.slice(0, 80),
      category: report.category,
      description: report.description.slice(0, 500),
      city: report.city.slice(0, 100),
      area: (report.area || '').slice(0, 120),
      latitude: typeof report.latitude === 'number' ? report.latitude : 28.6139,
      longitude: typeof report.longitude === 'number' ? report.longitude : 77.209,
      photoDataUrl: (report.photoDataUrl || '').slice(0, 250000),
      reportedAt: report.reportedAt.slice(0, 40),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadCommunityReports(): Promise<CommunityReport[]> {
  const path = 'communityReports';
  try {
    const q = query(
      collection(db, 'communityReports'),
      where('category', 'in', [
        'garbage_burning',
        'vehicle_idling',
        'visible_smoke',
        'construction_dust',
        'industrial_smoke',
        'road_dust',
      ]),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CommunityReport, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteCommunityReport(reportId: string): Promise<void> {
  const path = `communityReports/${reportId}`;
  try {
    await deleteDoc(doc(db, 'communityReports', reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
