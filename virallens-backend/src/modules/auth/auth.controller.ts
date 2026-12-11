import type { Request, Response } from "express";
import type { SignupResponse } from "../../types/api.js";
import { signupUser } from "./auth.service.js";
import type { SignupInput } from "./auth.schema.js";

export async function signup(req: Request, res: Response): Promise<void> {
  const body = req.body as SignupInput;
  const user = await signupUser(body);

  const response: SignupResponse = { data: { user } };
  res.status(201).json(response);
}
