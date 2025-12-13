import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

// Define the structure of our JSON data
interface HospitalRecord {
  Sr_No: number;
  Location_Coordinates: string;
  Location: string;
  Hospital_Name: string;
  Hospital_Category: string | number;
  Hospital_Care_Type: string | number;
  Discipline_Systems_of_Medicine: string | number;
  Address_Original_First_Line: string;
  State: string;
  District: string;
  Subdistrict: string | number;
  Pincode: number | string;
  Telephone: string | number;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const city = searchParams.get("city")?.toLowerCase().trim();
    const state = searchParams.get("state")?.toLowerCase().trim();
    const pinCode = searchParams.get("pinCode")?.trim();
    const subdistrict = searchParams.get("subdistrict")?.toLowerCase().trim();
    const limit = parseInt(searchParams.get("limit") || "20");

    if (!city && !state && !pinCode && !subdistrict) {
      return NextResponse.json(
        { error: "Please provide city, state, pinCode, or subdistrict" },
        { status: 400 }
      );
    }

    // Read the JSON file
    const jsonPath = path.join(process.cwd(), "csvjson.json");
    
    // Check if file exists
    if (!fs.existsSync(jsonPath)) {
      console.error("Hospital data file not found at:", jsonPath);
      return NextResponse.json(
        { error: "Hospital data not available" },
        { status: 500 }
      );
    }

    const fileContents = fs.readFileSync(jsonPath, "utf8");
    const allHospitals: HospitalRecord[] = JSON.parse(fileContents);

    let filteredHospitals = allHospitals;

    if (pinCode) {
      // Filter by Pincode - exact match (converting both to string for safety)
      filteredHospitals = allHospitals.filter(h => 
        h.Pincode?.toString().trim() === pinCode
      );
    } else if (subdistrict) {
      // Filter by Subdistrict
      filteredHospitals = allHospitals.filter(h => 
        (h.Subdistrict && typeof h.Subdistrict === 'string' && h.Subdistrict.toLowerCase().includes(subdistrict)) ||
        (h.Location && typeof h.Location === 'string' && h.Location.toLowerCase().includes(subdistrict))
      );
    } else if (city) {
      // Filter by City - search in District, Location, and Address
      filteredHospitals = allHospitals.filter(h => 
        (h.District && typeof h.District === 'string' && h.District.toLowerCase().includes(city)) ||
        (h.Location && typeof h.Location === 'string' && h.Location.toLowerCase().includes(city)) ||
        (h.Subdistrict && typeof h.Subdistrict === 'string' && h.Subdistrict.toLowerCase().includes(city))
      );
    } else if (state) {
      // Filter by State
      filteredHospitals = allHospitals.filter(h => 
        h.State && typeof h.State === 'string' && h.State.toLowerCase().includes(state)
      );
    }

    // Map to the frontend expected format
    const mappedHospitals = filteredHospitals.slice(0, limit).map((h, index) => ({
      id: h.Sr_No || index,
      name: h.Hospital_Name,
      address: h.Address_Original_First_Line || h.Location,
      city: h.District,
      subdistrict: typeof h.Subdistrict === 'string' && h.Subdistrict !== '0' ? h.Subdistrict : undefined,
      state: h.State,
      pincode: h.Pincode?.toString(),
      phone: h.Telephone && h.Telephone !== 0 ? h.Telephone.toString() : undefined,
      coordinates: h.Location_Coordinates
    }));

    return NextResponse.json({
      success: true,
      count: mappedHospitals.length,
      hospitals: mappedHospitals,
    });

  } catch (error: any) {
    console.error("Error processing hospital data:", error);
    // Log more details
    if (error instanceof SyntaxError) {
        console.error("JSON Syntax Error:", error.message);
    }
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}
