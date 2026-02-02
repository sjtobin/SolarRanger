import { NextRequest, NextResponse } from "next/server";

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const body = await request.json();

  const backendResponse = await fetch(
    `http://backend:8000/items/0`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );

  const text = await backendResponse.text();

  return new NextResponse(text, {
    status: backendResponse.status,
  });
}
