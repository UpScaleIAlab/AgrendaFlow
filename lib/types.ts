export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';
export type Service = { id: string; name: string; duration: number; price: number; active: boolean; allowed?: boolean };
export type WorkingDay = { day: string; enabled: boolean; open: string; close: string };
export type BlockedTime = { id: string; date: string; start: string; end: string; reason: string; weekdays?: number[]; recurring?: boolean };
export type Professional = { id: string; name: string; active: boolean; isDefault: boolean; createdAt?: string };
export type Appointment = { id: string; date: string; time: string; durationMinutes?: number; customer: string; phone: string; customerRut?: string; serviceId: string; professionalId: string; notes: string; status: AppointmentStatus };
export type AgendaData = { businessName: string; slug: string; phone: string; logoUrl: string | null; sector: string; plan: 'free' | 'premium' | 'blocked'; bookingCount: number; professionals: Professional[]; selectedProfessionalId: string; services: Service[]; hours: WorkingDay[]; blocked: BlockedTime[]; appointments: Appointment[] };
