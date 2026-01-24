import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

// Force dynamic rendering
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const email = session.user.email;

    // Calculate date for 90 days ago to limit vitals history
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    // Parallelize all DB queries
    // 1. User & Relations (Vitals, Labs, Appointments, Reminders)
    // 2. Prescriptions (linked by email)
    // 3. Medicine Data (linked by email)
    const [userWithRelations, prescriptions, medicineData] = await Promise.all([
      prisma.user.findUnique({
        where: { email },
        include: {
          vitals: {
            where: { date: { gte: ninetyDaysAgo } },
            orderBy: { date: 'desc' },
            take: 100
          },
          labs: {
            orderBy: { date: 'desc' },
            take: 100
          },
          appointments: {
            orderBy: { startTime: 'asc' },
            where: { startTime: { gte: new Date() } }
          },
          reminders: {
            orderBy: { reminderTime: 'asc' }
          }
        }
      }),
      prisma.prescription.findMany({
        where: { userEmail: email },
        orderBy: { prescriptionDate: 'desc' }
      }),
      prisma.medicineData.findUnique({
        where: { userEmail: email }
      })
    ]);

    // Format Vitals
    const formattedVitals = (userWithRelations?.vitals || []).map(v => ({
      time: v.date.toISOString().split('T')[0],
      date: v.date.toISOString().split('T')[0],
      hr: v.heartRate,
      spo2: v.spo2,
      ...(v.bpSystolic && v.bpDiastolic && {
        bp: { systolic: v.bpSystolic, diastolic: v.bpDiastolic }
      }),
      ...(v.weight && { weight: v.weight }),
      ...(v.temperature && { temperature: v.temperature }),
    }));

    // Format Labs
    const formattedLabs = (userWithRelations?.labs || []).map(l => ({
      id: l.id,
      name: l.name,
      value: l.value,
      unit: l.unit,
      date: l.date.toISOString().split('T')[0],
      normalRange: { min: l.normalRangeMin || 0, max: l.normalRangeMax || 0 },
      category: l.category || 'General'
    }));

    // Format Prescriptions
    const formattedPrescriptions = (prescriptions || []).map(p => {
      let medicines = [];
      let takenLog = [];
      
      try {
        medicines = JSON.parse(p.medicines || '[]');
      } catch (e) { console.error('Error parsing medicines JSON', e); }
      
      try {
        takenLog = JSON.parse(p.takenLog || '[]');
      } catch (e) { console.error('Error parsing takenLog JSON', e); }

      return {
        id: p.id,
        doctorName: p.doctorName,
        reason: p.reason,
        prescriptionDate: p.prescriptionDate.toISOString().split('T')[0],
        medicines: medicines,
        reportId: p.reportId,
        reportName: p.reportName,
        comments: p.comments,
        takenLog: takenLog
      };
    });

    // Format Medicine Data
    let stock = {};
    let frequency = {};
    let favorites = [];

    if (medicineData) {
      try { stock = JSON.parse(medicineData.stock || '{}'); } catch (e) {}
      try { frequency = JSON.parse(medicineData.frequency || '{}'); } catch (e) {}
      try { favorites = JSON.parse(medicineData.favorites || '[]'); } catch (e) {}
    }

    // Format Appointments
    const formattedAppointments = (userWithRelations?.appointments || []).map(a => ({
      id: a.id,
      title: a.title,
      date: a.startTime.toISOString().split('T')[0],
      time: a.startTime.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
    }));
    
    // Format Reminders
    const formattedReminders = (userWithRelations?.reminders || []).map(r => ({
      id: r.id,
      text: r.title,
      time: r.reminderTime.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' }),
      done: r.isCompleted
    }));

    return NextResponse.json({
      vitals: formattedVitals,
      labs: formattedLabs,
      prescriptions: formattedPrescriptions,
      medicineData: {
        stock,
        frequency,
        favorites
      },
      appointments: formattedAppointments,
      reminders: formattedReminders
    });

  } catch (error) {
    console.error("Dashboard data API error:", error);
    return NextResponse.json({ error: "Failed to fetch dashboard data" }, { status: 500 });
  }
}
