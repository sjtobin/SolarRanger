import { NextRequest, NextResponse } from "next/server";

export async function GET(_request: NextRequest, { params }: { params: { jobId: string } }) {
  const backendResponse = await fetch(`http://backend:8000/jobs/${params.jobId}/results`);
  const data = await backendResponse.json();
  return NextResponse.json(data, { status: backendResponse.status });
}

