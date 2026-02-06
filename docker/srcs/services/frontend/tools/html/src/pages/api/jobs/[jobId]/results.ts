import type { NextApiRequest, NextApiResponse } from "next";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") return res.status(405).end();

  const { jobId } = req.query;
  const backendResponse = await fetch(`http://backend:8000/jobs/${jobId}/results`);
  const data = await backendResponse.json();

  res.status(backendResponse.status).json(data);
}

