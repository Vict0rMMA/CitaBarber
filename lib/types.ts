export type SlotStatus = 'free' | 'booked' | 'past';

export type Slot = {
  time: string; // HH:MM hora Colombia
  startsAt: string; // ISO UTC
  status: SlotStatus;
  appointment?: { id: string; clientName: string; clientPhone: string; confirmed: boolean; bookedBy?: string; notice?: 'late' | 'early' | null };
};

export type Barber = { id: string; name: string };

export type AvailabilityDay = { weekday: number; start: string; end: string };

/** Excepción para una fecha concreta: día libre (off) u horario especial (start/end). */
export type DayOverride = { date: string; off?: boolean; start?: string; end?: string };
