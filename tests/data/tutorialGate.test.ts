import { beforeEach, describe, expect, it, vi } from "vitest";

const { storage, asyncStorageMock } = vi.hoisted(() => {
  const tutorialGateStorage = new Map<string, string>();

  return {
    storage: tutorialGateStorage,
    asyncStorageMock: {
      getItem: vi.fn(async (key: string) => tutorialGateStorage.get(key) ?? null),
      setItem: vi.fn(async (key: string, value: string) => {
        tutorialGateStorage.set(key, value);
      }),
    },
  };
});

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: asyncStorageMock,
}));

import {
  hasSeenTutorial,
  markTutorialSeen,
  migrateLegacyTutorialStatus,
} from "../../src/data/cache/tutorialGate";
import { storageKeys } from "../../src/data/cache/storageKeys";

describe("tutorial gate", () => {
  beforeEach(() => {
    storage.clear();
    vi.clearAllMocks();
  });

  it("tracks tutorial exposure per user id", async () => {
    await markTutorialSeen("guest-1");

    await expect(hasSeenTutorial("guest-1")).resolves.toBe(true);
    await expect(hasSeenTutorial("guest-2")).resolves.toBe(false);
  });

  it("does not treat legacy install-wide state as seen for a different new user", async () => {
    storage.set(storageKeys.tutorialStatus, "complete");

    await expect(hasSeenTutorial("new-user")).resolves.toBe(false);
  });

  it("migrates legacy seen state onto the restored current user", async () => {
    storage.set(storageKeys.tutorialStatus, "pending");

    await migrateLegacyTutorialStatus("guest-1");

    await expect(hasSeenTutorial("guest-1")).resolves.toBe(true);
    expect(storage.get(storageKeys.tutorialStatus)).toBe(
      JSON.stringify({ seenUserIds: ["guest-1"] }),
    );
  });
});
