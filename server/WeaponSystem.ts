import { type CustomMatchRules, DEFAULT_MATCH_RULES } from '../shared/constants.ts';
import { WEAPONS, type WeaponDefinition, type WeaponId } from '../shared/weapons.ts';

export interface PlayerWeaponState {
  currentWeaponId: WeaponId;
  slots: Record<
    WeaponId,
    {
      ammo: number;
      reserve: number;
    }
  >;
  isReloading: boolean;
  reloadEndTimeMs: number;
  lastFireTimeMs: number;
  switchEndTimeMs: number;
  processedShotSeqs: Set<number>;
  burstShotsRemaining: number;
  burstCooldownUntilMs: number;
  chargeStartTimeMs: number;
  lastChargeDurationSec: number;
  heat: number;
  overheatedUntilMs: number;
  shieldActive: boolean;
  shieldHp: number;
  allowedLoadoutWeaponIds?: WeaponId[];
}

export function createInitialWeaponState(
  defaultWeapon: WeaponId = 'assault_rifle',
  allowedLoadoutWeaponIds?: WeaponId[]
): PlayerWeaponState {
  const slots = {} as Record<WeaponId, { ammo: number; reserve: number }>;
  for (const id of Object.keys(WEAPONS) as WeaponId[]) {
    slots[id] = {
      ammo: WEAPONS[id].magazineSize,
      reserve: WEAPONS[id].reserveAmmo,
    };
  }
  const initialShieldHp = WEAPONS[defaultWeapon]?.shieldConfig?.maxPool || 100;
  return {
    currentWeaponId: defaultWeapon,
    slots,
    isReloading: false,
    reloadEndTimeMs: 0,
    lastFireTimeMs: 0,
    switchEndTimeMs: 0,
    processedShotSeqs: new Set<number>(),
    burstShotsRemaining: 0,
    burstCooldownUntilMs: 0,
    chargeStartTimeMs: 0,
    lastChargeDurationSec: 0,
    heat: 0,
    overheatedUntilMs: 0,
    shieldActive: false,
    shieldHp: initialShieldHp,
    allowedLoadoutWeaponIds,
  };
}

export class WeaponSystem {
  public static resetAllAmmo(state: PlayerWeaponState): void {
    for (const id of Object.keys(WEAPONS) as WeaponId[]) {
      state.slots[id] = {
        ammo: WEAPONS[id].magazineSize,
        reserve: WEAPONS[id].reserveAmmo,
      };
    }
    state.isReloading = false;
    state.reloadEndTimeMs = 0;
    state.burstShotsRemaining = 0;
    state.burstCooldownUntilMs = 0;
    state.chargeStartTimeMs = 0;
    state.lastChargeDurationSec = 0;
    state.heat = 0;
    state.overheatedUntilMs = 0;
    state.shieldActive = false;
    state.shieldHp = WEAPONS[state.currentWeaponId]?.shieldConfig?.maxPool || 100;
  }

  public static selectWeapon(
    state: PlayerWeaponState,
    weaponId: WeaponId,
    nowMs: number,
    customRules?: Partial<CustomMatchRules>
  ): boolean {
    if (!WEAPONS[weaponId]) return false;
    if (state.currentWeaponId === weaponId) return false;

    const rules = { ...DEFAULT_MATCH_RULES, ...(customRules || {}) };
    if (
      rules.enforceLoadout &&
      state.allowedLoadoutWeaponIds &&
      state.allowedLoadoutWeaponIds.length > 0 &&
      !state.allowedLoadoutWeaponIds.includes(weaponId)
    ) {
      return false;
    }

    // Switching weapons cancels any active reload, burst, charge, or shield
    state.isReloading = false;
    state.reloadEndTimeMs = 0;
    state.burstShotsRemaining = 0;
    state.burstCooldownUntilMs = 0;
    state.chargeStartTimeMs = 0;
    state.shieldActive = false;
    state.currentWeaponId = weaponId;
    state.shieldHp = WEAPONS[weaponId]?.shieldConfig?.maxPool || 100;
    state.switchEndTimeMs = nowMs + WEAPONS[weaponId].switchDurationSec * 1000;
    return true;
  }

  public static startReload(
    state: PlayerWeaponState,
    nowMs: number,
    customRules?: Partial<CustomMatchRules>
  ): boolean {
    if (state.isReloading) return false;
    const rules = { ...DEFAULT_MATCH_RULES, ...(customRules || {}) };
    const weapon: WeaponDefinition = WEAPONS[state.currentWeaponId];
    const slot = state.slots[state.currentWeaponId];
    if (!weapon || !slot) return false;

    if (slot.ammo >= weapon.magazineSize) return false;
    if (!rules.infiniteAmmo && slot.reserve <= 0) return false;

    state.isReloading = true;
    state.burstShotsRemaining = 0;
    state.chargeStartTimeMs = 0;
    const durationSec = Math.max(0.08, weapon.reloadDurationSec * rules.reloadMultiplier);
    state.reloadEndTimeMs = nowMs + durationSec * 1000;
    return true;
  }

  public static tickReload(
    state: PlayerWeaponState,
    nowMs: number,
    customRules?: Partial<CustomMatchRules>
  ): boolean {
    if (!state.isReloading) return false;
    if (nowMs < state.reloadEndTimeMs) return false;

    const rules = { ...DEFAULT_MATCH_RULES, ...(customRules || {}) };
    const weapon = WEAPONS[state.currentWeaponId];
    const slot = state.slots[state.currentWeaponId];
    const needed = Math.max(0, weapon.magazineSize - slot.ammo);

    if (rules.infiniteAmmo) {
      slot.ammo = weapon.magazineSize;
      slot.reserve = weapon.reserveAmmo;
    } else {
      const transferred = Math.min(needed, slot.reserve);
      slot.ammo += transferred;
      slot.reserve -= transferred;
    }

    state.isReloading = false;
    state.reloadEndTimeMs = 0;
    return true;
  }

  public static tickHeat(state: PlayerWeaponState, dtSec: number, nowMs: number): void {
    const weapon = WEAPONS[state.currentWeaponId];
    if (!weapon) return;
    const coolRate = weapon.heatConfig?.coolPerSec ?? 0.35;
    if (state.heat > 0) {
      state.heat = Math.max(0, state.heat - coolRate * dtSec);
    }
    if (state.overheatedUntilMs > 0 && nowMs >= state.overheatedUntilMs) {
      state.overheatedUntilMs = 0;
    }
  }

  public static setShieldActive(state: PlayerWeaponState, active: boolean): boolean {
    const weapon = WEAPONS[state.currentWeaponId];
    if (active && !weapon?.shieldConfig) {
      return false;
    }
    if (active && state.shieldHp <= 0) {
      state.shieldActive = false;
      return false;
    }
    state.shieldActive = active;
    return true;
  }

  public static startCharge(state: PlayerWeaponState, nowMs: number): void {
    if (state.chargeStartTimeMs <= 0) {
      state.chargeStartTimeMs = nowMs;
    }
  }

  public static getChargeMultipliers(
    weapon: WeaponDefinition,
    chargeDurationSec: number
  ): { damageScale: number; spreadScale: number; chargeRatio: number } {
    if (!weapon.chargeConfig || !weapon.chargeConfig.maxChargeSec) {
      return { damageScale: 1, spreadScale: 1, chargeRatio: 0 };
    }
    const ratio = Math.max(
      0,
      Math.min(1, chargeDurationSec / weapon.chargeConfig.maxChargeSec)
    );
    const minMult = 1.0;
    const maxMult = weapon.chargeConfig.maxDamageMultiplier ?? 1.4;
    const damageScale = minMult + (maxMult - minMult) * ratio;
    const spreadMin = weapon.chargeConfig.minSpreadMultiplier ?? 0.75;
    const spreadScale = 1 - (1 - spreadMin) * ratio;
    return { damageScale, spreadScale, chargeRatio: ratio };
  }

  public static releaseCharge(
    state: PlayerWeaponState,
    nowMs: number
  ): { damageScale: number; spreadScale: number; chargeRatio: number } {
    const weapon = WEAPONS[state.currentWeaponId];
    if (state.chargeStartTimeMs <= 0 || !weapon) {
      state.lastChargeDurationSec = 0;
      return { damageScale: 1, spreadScale: 1, chargeRatio: 0 };
    }
    const elapsedSec = Math.max(0, (nowMs - state.chargeStartTimeMs) / 1000);
    state.chargeStartTimeMs = 0;
    state.lastChargeDurationSec = elapsedSec;
    return WeaponSystem.getChargeMultipliers(weapon, elapsedSec);
  }

  public static canFire(
    state: PlayerWeaponState,
    weaponId: WeaponId,
    shotSeq: number,
    nowMs: number,
    customRules?: Partial<CustomMatchRules>
  ): { allowed: boolean; reason?: string } {
    if (state.currentWeaponId !== weaponId) {
      return { allowed: false, reason: 'WEAPON_MISMATCH' };
    }
    const rules = { ...DEFAULT_MATCH_RULES, ...(customRules || {}) };
    if (
      rules.enforceLoadout &&
      state.allowedLoadoutWeaponIds &&
      state.allowedLoadoutWeaponIds.length > 0 &&
      !state.allowedLoadoutWeaponIds.includes(weaponId)
    ) {
      return { allowed: false, reason: 'LOADOUT_RESTRICTED' };
    }
    if (state.processedShotSeqs.has(shotSeq)) {
      return { allowed: false, reason: 'DUPLICATE_SHOT_SEQ' };
    }
    if (state.isReloading) {
      return { allowed: false, reason: 'RELOADING' };
    }
    if (state.shieldActive) {
      return { allowed: false, reason: 'SHIELD_DEPLOYED' };
    }
    if (state.overheatedUntilMs > 0 && nowMs < state.overheatedUntilMs) {
      return { allowed: false, reason: 'OVERHEATED' };
    }
    if (nowMs < state.switchEndTimeMs) {
      return { allowed: false, reason: 'SWITCHING_WEAPON' };
    }
    if (nowMs < state.burstCooldownUntilMs) {
      return { allowed: false, reason: 'BURST_COOLDOWN' };
    }

    const weapon = WEAPONS[weaponId];
    const slot = state.slots[weaponId];
    if (!weapon || !slot || slot.ammo <= 0) {
      return { allowed: false, reason: 'EMPTY_MAGAZINE' };
    }

    const rateMult = Math.max(0.5, rules.fireRateMultiplier);
    const isMidBurst =
      weapon.fireMode === 'burst' &&
      (weapon.burstCount ?? 1) > 1 &&
      state.burstShotsRemaining > 0;
    const baseIntervalMs = isMidBurst
      ? weapon.burstIntervalMs ?? weapon.fireIntervalMs
      : weapon.fireIntervalMs;
    const effectiveIntervalMs = baseIntervalMs / rateMult;

    // Enforce <= 10% fire-rate tolerance
    const minAllowedDeltaMs = Math.max(0, effectiveIntervalMs * 0.9 - 8);
    if (state.lastFireTimeMs > 0 && nowMs - state.lastFireTimeMs < minAllowedDeltaMs) {
      return { allowed: false, reason: 'FIRE_RATE_EXCEEDED' };
    }

    return { allowed: true };
  }

  public static consumeAmmoForShot(
    state: PlayerWeaponState,
    shotSeq: number,
    nowMs: number,
    customRules?: Partial<CustomMatchRules>
  ): void {
    const rules = { ...DEFAULT_MATCH_RULES, ...(customRules || {}) };
    const weapon = WEAPONS[state.currentWeaponId];
    const slot = state.slots[state.currentWeaponId];
    if (slot && slot.ammo > 0) {
      slot.ammo -= 1;
    }
    state.lastFireTimeMs = nowMs;
    state.processedShotSeqs.add(shotSeq);
    if (state.processedShotSeqs.size > 256) {
      const oldest = state.processedShotSeqs.values().next().value;
      if (oldest !== undefined) {
        state.processedShotSeqs.delete(oldest);
      }
    }

    const rateMult = Math.max(0.5, rules.fireRateMultiplier);

    // Burst fire state progression
    if (weapon && weapon.fireMode === 'burst' && (weapon.burstCount ?? 1) > 1) {
      const burstCount = weapon.burstCount!;
      if (state.burstShotsRemaining <= 0) {
        state.burstShotsRemaining = burstCount - 1;
      } else {
        state.burstShotsRemaining -= 1;
      }
      if (state.burstShotsRemaining <= 0 || (slot && slot.ammo === 0)) {
        state.burstShotsRemaining = 0;
        const cooldownMs = (weapon.burstCooldownMs ?? weapon.fireIntervalMs * 2.5) / rateMult;
        state.burstCooldownUntilMs = nowMs + cooldownMs;
      }
    }

    // Overheat beam / plasma heat accumulation
    if (weapon?.heatConfig) {
      state.heat = Math.min(1, state.heat + weapon.heatConfig.heatPerShot);
      if (state.heat >= 1) {
        const lockoutSec = weapon.heatConfig.overheatLockoutSec ?? 1.6;
        state.overheatedUntilMs = nowMs + lockoutSec * 1000;
      }
    }

    // Auto-start reload if magazine reaches 0 and reserve ammo (or infinite ammo) remains
    if (slot && slot.ammo === 0 && (rules.infiniteAmmo || slot.reserve > 0)) {
      WeaponSystem.startReload(state, nowMs, rules);
    }
  }

  /**
   * Server-authoritative elimination reserve ammo reward (+30 AMMO default).
   * Adds strictly to the currently equipped weapon's reserve ammo pool,
   * clamped to the weapon's configured maximum reserve capacity.
   * Never alters the active magazine count.
   */
  public static grantEliminationReserveAmmo(
    state: PlayerWeaponState,
    bonusAmount = 30
  ): {
    weaponId: WeaponId;
    ammoGranted: number;
    ammoFull: boolean;
    newReserve: number;
    maxReserve: number;
  } {
    const weaponId = state.currentWeaponId;
    const weapon = WEAPONS[weaponId];
    const slot = state.slots[weaponId];
    if (!weapon || !slot) {
      return {
        weaponId,
        ammoGranted: 0,
        ammoFull: true,
        newReserve: 0,
        maxReserve: 0,
      };
    }

    const maxReserve = Math.max(0, Math.floor(weapon.reserveAmmo));
    const currentReserve = Math.max(0, Math.floor(slot.reserve));
    const safeBonus = Math.max(0, Math.floor(bonusAmount));
    const headroom = Math.max(0, maxReserve - currentReserve);
    const ammoGranted = Math.min(safeBonus, headroom);
    slot.reserve = currentReserve + ammoGranted;

    return {
      weaponId,
      ammoGranted,
      ammoFull: ammoGranted === 0 && currentReserve >= maxReserve,
      newReserve: slot.reserve,
      maxReserve,
    };
  }
}
