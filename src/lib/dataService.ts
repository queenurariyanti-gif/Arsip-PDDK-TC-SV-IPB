import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  cleanStr,
  cleanUrl,
  LIMITS,
  makeSafeDocId,
  sanitizeEmailKey,
  sha256Hex,
} from './validation';
import type {
  AttendanceRecord,
  AuthorizedEmail,
  CalendarEvent,
  Jobdesk,
  Letter,
  LetterTemplate,
  Meeting,
  Member,
  MemberContact,
  Program,
  WorkspaceSettings,
} from '../types';

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Silakan login terlebih dahulu.');
  return uid;
}

export async function fetchWorkspaceSettings(): Promise<WorkspaceSettings | null> {
  const path = 'settings/workspace';
  try {
    const snap = await getDoc(doc(db, 'settings', 'workspace'));
    if (!snap.exists()) return null;
    return snap.data() as WorkspaceSettings;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveWorkspaceSettings(
  settings: Omit<WorkspaceSettings, 'updatedAt' | 'updatedBy'>,
  isCreate: boolean
): Promise<void> {
  const uid = requireUid();
  const path = 'settings/workspace';
  const payload = {
    departmentName: cleanStr(settings.departmentName, LIMITS.departmentName),
    cabinetName: cleanStr(settings.cabinetName, LIMITS.cabinetName),
    activePeriodId: settings.activePeriodId,
    periods: settings.periods.slice(0, 20),
    editPinHash: settings.editPinHash.slice(0, 128),
    seedInitialized: Boolean(settings.seedInitialized),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };
  try {
    if (isCreate) {
      await setDoc(doc(db, 'settings', 'workspace'), payload);
    } else {
      await updateDoc(doc(db, 'settings', 'workspace'), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function checkIsAuthorizedPengurus(email: string, uid: string): Promise<{ isAdmin: boolean; isPengurus: boolean }> {
  const normalized = email.trim().toLowerCase();
  if (normalized === 'nurariynti@gmail.com') {
    return { isAdmin: true, isPengurus: true };
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', uid));
    if (adminSnap.exists()) {
      return { isAdmin: true, isPengurus: true };
    }
  } catch {
    // Non-admins may get denied if rules change; fall through to allowlist check
  }
  try {
    const key = sanitizeEmailKey(normalized);
    const emailSnap = await getDoc(doc(db, 'authorizedEmails', key));
    if (emailSnap.exists()) {
      const data = emailSnap.data() as { email?: string; role?: string };
      if (data.email?.toLowerCase() === normalized) {
        return { isAdmin: data.role === 'admin', isPengurus: true };
      }
    }
  } catch {
    return { isAdmin: false, isPengurus: false };
  }
  return { isAdmin: false, isPengurus: false };
}

export async function fetchAuthorizedEmails(): Promise<AuthorizedEmail[]> {
  const path = 'authorizedEmails';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuthorizedEmail, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAuthorizedEmail(email: string, displayName: string, role: 'pengurus' | 'admin'): Promise<void> {
  const uid = requireUid();
  const normalized = email.trim().toLowerCase();
  const key = sanitizeEmailKey(normalized);
  const path = `authorizedEmails/${key}`;
  try {
    await setDoc(doc(db, 'authorizedEmails', key), {
      email: normalized.slice(0, LIMITS.email),
      displayName: cleanStr(displayName, LIMITS.memberName),
      role,
      addedBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAuthorizedEmail(emailKey: string): Promise<void> {
  const path = `authorizedEmails/${emailKey}`;
  try {
    await deleteDoc(doc(db, 'authorizedEmails', emailKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchMembers(): Promise<Member[]> {
  const path = 'members';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Member, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMemberContact(memberId: string): Promise<MemberContact | null> {
  const path = `members/${memberId}/private/contact`;
  try {
    const snap = await getDoc(doc(db, 'members', memberId, 'private', 'contact'));
    return snap.exists() ? (snap.data() as MemberContact) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveMember(
  input: Omit<Member, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  contact: { email: string; phone: string; address: string },
  existingId?: string
): Promise<string> {
  const uid = requireUid();
  const id = existingId || makeSafeDocId('mbr');
  const path = `members/${id}`;
  const basePayload = {
    name: cleanStr(input.name, LIMITS.memberName),
    nim: cleanStr(input.nim, LIMITS.nim),
    division: cleanStr(input.division, LIMITS.division),
    role: cleanStr(input.role, LIMITS.role),
    periodId: input.periodId,
    birthDate: input.birthDate.trim(),
    status: input.status,
    notes: cleanStr(input.notes, LIMITS.notes),
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingId) {
      await updateDoc(doc(db, 'members', id), basePayload);
    } else {
      await setDoc(doc(db, 'members', id), {
        ...basePayload,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }

    const contactRef = doc(db, 'members', id, 'private', 'contact');
    const contactPayload = {
      email: cleanStr(contact.email, LIMITS.email),
      phone: cleanStr(contact.phone, LIMITS.phone),
      address: cleanStr(contact.address, LIMITS.address),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    };
    const existingContact = existingId ? await getDoc(contactRef) : null;
    if (existingContact && existingContact.exists()) {
      await updateDoc(contactRef, contactPayload);
    } else {
      await setDoc(contactRef, contactPayload);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteMember(memberId: string): Promise<void> {
  const path = `members/${memberId}`;
  try {
    await deleteDoc(doc(db, 'members', memberId, 'private', 'contact')).catch(() => undefined);
    await deleteDoc(doc(db, 'members', memberId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchPrograms(): Promise<Program[]> {
  const path = 'programs';
  try {
    const snap = await getDocs(query(collection(db, path), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Program, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveProgram(
  input: Omit<Program, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const uid = requireUid();
  const id = existingId || makeSafeDocId('prg');
  const path = `programs/${id}`;
  const score = Math.max(0, Math.min(100, Number.isFinite(input.score) ? Math.round(input.score) : 0));
  const payload = {
    title: cleanStr(input.title, LIMITS.title),
    category: input.category,
    periodId: input.periodId,
    pic: cleanStr(input.pic, LIMITS.pic),
    schedule: cleanStr(input.schedule, LIMITS.schedule),
    status: input.status,
    target: cleanStr(input.target, LIMITS.target),
    realization: cleanStr(input.realization, LIMITS.realization),
    score,
    evaluation: cleanStr(input.evaluation, LIMITS.evaluation),
    followUp: cleanStr(input.followUp, LIMITS.followUp),
    docLink: cleanUrl(input.docLink),
    updatedAt: serverTimestamp(),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'programs', id), payload);
    } else {
      await setDoc(doc(db, 'programs', id), {
        ...payload,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteProgram(id: string): Promise<void> {
  const path = `programs/${id}`;
  try {
    await deleteDoc(doc(db, 'programs', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchLetters(): Promise<Letter[]> {
  const path = 'letters';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Letter, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveLetter(
  input: Omit<Letter, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const uid = requireUid();
  const id = existingId || makeSafeDocId('ltr');
  const path = `letters/${id}`;
  const payload = {
    letterNumber: cleanStr(input.letterNumber, LIMITS.letterNumber),
    type: input.type,
    subject: cleanStr(input.subject, LIMITS.subject),
    counterparty: cleanStr(input.counterparty, LIMITS.counterparty),
    letterDate: input.letterDate,
    dueDate: input.dueDate,
    periodId: input.periodId,
    trackerStatus: input.trackerStatus,
    pic: cleanStr(input.pic, LIMITS.pic),
    notes: cleanStr(input.notes, LIMITS.letterNotes),
    fileUrl: cleanUrl(input.fileUrl),
    updatedAt: serverTimestamp(),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'letters', id), payload);
    } else {
      await setDoc(doc(db, 'letters', id), {
        ...payload,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteLetter(id: string): Promise<void> {
  const path = `letters/${id}`;
  try {
    await deleteDoc(doc(db, 'letters', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchLetterTemplates(): Promise<LetterTemplate[]> {
  const path = 'letterTemplates';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LetterTemplate, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveLetterTemplate(
  input: Omit<LetterTemplate, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const uid = requireUid();
  const id = existingId || makeSafeDocId('tpl');
  const path = `letterTemplates/${id}`;
  const payload = {
    title: cleanStr(input.title, LIMITS.title),
    category: input.category,
    summary: cleanStr(input.summary, LIMITS.templateSummary),
    body: cleanStr(input.body, LIMITS.templateBody),
    placeholders: input.placeholders
      .map((p) => cleanStr(p, 240))
      .filter(Boolean)
      .slice(0, 15),
    docUrl: cleanUrl(input.docUrl),
    updatedAt: serverTimestamp(),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'letterTemplates', id), payload);
    } else {
      await setDoc(doc(db, 'letterTemplates', id), {
        ...payload,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteLetterTemplate(id: string): Promise<void> {
  const path = `letterTemplates/${id}`;
  try {
    await deleteDoc(doc(db, 'letterTemplates', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCalendarEvents(): Promise<CalendarEvent[]> {
  const path = 'calendarEvents';
  try {
    const snap = await getDocs(query(collection(db, path), limit(250)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CalendarEvent, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCalendarEvent(
  input: Omit<CalendarEvent, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const uid = requireUid();
  const id = existingId || makeSafeDocId('evt');
  const path = `calendarEvents/${id}`;
  const payload = {
    title: cleanStr(input.title, LIMITS.title),
    calendarType: input.calendarType,
    category: input.category,
    startDate: input.startDate,
    endDate: input.endDate,
    location: cleanStr(input.location, LIMITS.location),
    description: cleanStr(input.description, LIMITS.description),
    periodId: input.periodId,
    updatedAt: serverTimestamp(),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'calendarEvents', id), payload);
    } else {
      await setDoc(doc(db, 'calendarEvents', id), {
        ...payload,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteCalendarEvent(id: string): Promise<void> {
  const path = `calendarEvents/${id}`;
  try {
    await deleteDoc(doc(db, 'calendarEvents', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchJobdesks(): Promise<Jobdesk[]> {
  const path = 'jobdesks';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Jobdesk, 'id'>) }))
      .sort((a, b) => a.order - b.order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveJobdesk(
  input: Omit<Jobdesk, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const uid = requireUid();
  const id = existingId || makeSafeDocId('jbd');
  const path = `jobdesks/${id}`;
  const orderVal = Math.max(0, Math.min(999, Number.isFinite(input.order) ? Math.round(input.order) : 0));
  const payload = {
    title: cleanStr(input.title, 120),
    division: cleanStr(input.division, 80),
    summary: cleanStr(input.summary, LIMITS.jobdeskSummary),
    responsibilities: input.responsibilities
      .map((r) => cleanStr(r, 240))
      .filter(Boolean)
      .slice(0, 20),
    cadence: cleanStr(input.cadence, LIMITS.cadence),
    sopUrl: cleanUrl(input.sopUrl),
    order: orderVal,
    updatedAt: serverTimestamp(),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'jobdesks', id), payload);
    } else {
      await setDoc(doc(db, 'jobdesks', id), {
        ...payload,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteJobdesk(id: string): Promise<void> {
  const path = `jobdesks/${id}`;
  try {
    await deleteDoc(doc(db, 'jobdesks', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchMeetings(): Promise<Meeting[]> {
  const path = 'meetings';
  try {
    const snap = await getDocs(query(collection(db, path), limit(120)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Meeting, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveMeeting(
  input: Omit<Meeting, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<string> {
  const uid = requireUid();
  const id = existingId || makeSafeDocId('mtg');
  const path = `meetings/${id}`;
  const payload = {
    title: cleanStr(input.title, LIMITS.title),
    meetingDate: input.meetingDate,
    location: cleanStr(input.location, LIMITS.location),
    summary: cleanStr(input.summary, LIMITS.meetingSummary),
    minutesUrl: cleanUrl(input.minutesUrl),
    periodId: input.periodId,
    updatedAt: serverTimestamp(),
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, 'meetings', id), payload);
    } else {
      await setDoc(doc(db, 'meetings', id), {
        ...payload,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteMeeting(id: string): Promise<void> {
  const path = `meetings/${id}`;
  try {
    await deleteDoc(doc(db, 'meetings', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAttendance(meetingId: string): Promise<AttendanceRecord[]> {
  const path = `meetings/${meetingId}/attendance`;
  try {
    const snap = await getDocs(query(collection(db, 'meetings', meetingId, 'attendance'), limit(150)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAttendanceEntry(
  meetingId: string,
  memberId: string,
  entry: Omit<AttendanceRecord, 'id' | 'updatedBy' | 'updatedAt'>,
  isExisting: boolean
): Promise<void> {
  const uid = requireUid();
  const path = `meetings/${meetingId}/attendance/${memberId}`;
  const payload = {
    memberName: cleanStr(entry.memberName, LIMITS.memberName),
    division: cleanStr(entry.division, LIMITS.division),
    status: entry.status,
    note: cleanStr(entry.note, LIMITS.attendanceNote),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };
  try {
    const ref = doc(db, 'meetings', meetingId, 'attendance', memberId);
    if (isExisting) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function hashPinValue(pin: string): Promise<string> {
  return sha256Hex(`pendikab-archive:${pin.trim()}`);
}
