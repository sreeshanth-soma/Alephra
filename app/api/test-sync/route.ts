import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    // Test 1: Check session
    const session = await getServerSession(authOptions);
    
    // Test 2: Check database connection
    await prisma.$connect();
    const userCount = await prisma.user.count();
    const vitalCount = await prisma.vital.count();
    const labCount = await prisma.lab.count();
    
    // Test 3: Check environment variables
    const envCheck = {
      DATABASE_URL: process.env.DATABASE_URL ? "✅ Set" : "❌ Missing",
      NEXTAUTH_URL: process.env.NEXTAUTH_URL || "❌ Not set",
      NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET ? "✅ Set" : "❌ Missing",
      GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID ? "✅ Set" : "❌ Missing",
      GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET ? "✅ Set" : "❌ Missing",
    };
    
    return NextResponse.json({
      status: "✅ All systems operational",
      session: session ? {
        user: session.user?.email,
        authenticated: true
      } : {
        authenticated: false,
        message: "Not signed in"
      },
      database: {
        connected: true,
        users: userCount,
        vitals: vitalCount,
        labs: labCount
      },
      environment: envCheck,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    return NextResponse.json({
      status: "❌ System check failed",
      error: error.message,
      environment: {
        DATABASE_URL: process.env.DATABASE_URL ? "Set (but connection failed)" : "❌ Missing",
        NEXTAUTH_URL: process.env.NEXTAUTH_URL || "❌ Not set",
        NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET ? "✅ Set" : "❌ Missing",
      },
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}
