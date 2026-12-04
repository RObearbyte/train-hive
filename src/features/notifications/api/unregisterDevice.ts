import { currentPushToken, forgetPushDevice, readProjectId, readPushEnvironment } from './pushNative';
import { unregisterPushToken } from './pushTokens';
import { isPushNativeAvailable } from '../domain/pushState';

/**
 * Stops pushes for this installation before signing out: removes its push token
 * from the account on the server (the account cannot be recovered afterwards, so
 * a leftover token would keep delivering its notifications to this device).
 * Does nothing where push cannot work (Expo Go on Android, no project id, a
 * browser without push). Throws on failure; the caller treats it as best effort.
 */
export async function unregisterThisDevice(): Promise<void> {
  if (!isPushNativeAvailable(readPushEnvironment())) return;
  const projectId = readProjectId();
  if (projectId === null) return;
  const token = await currentPushToken(projectId);
  if (token === null) return;
  try {
    await unregisterPushToken(token);
  } finally {
    // Even if the server could not be told, this browser stops receiving.
    await forgetPushDevice();
  }
}
