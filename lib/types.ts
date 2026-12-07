export type SlotStatus = 'free' | 'booked' | 'past';

export type Slot = {
  time: string; // HH:MM hora Colombia
  startsAt: string; // ISO UTC
  status: SlotStatus;
  appointment?: { id: string; clientName: string; clientPhone: string; confirmed: boolean; bookedBy?: string };
};

export type Barber = { id: string; name: string };

export type AvailabilityDay = { weekday: number; start: string; end: string };
