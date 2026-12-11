import type { Request, Response } from "express";
import type { SignupResponse, LoginResponse } from "../../types/api.js";
import { signupUser, loginUser } from "./auth.service.js";
import type { SignupInput, LoginInput } from "./auth.schema.js";

export async function signup(req: Request, res: Response): Promise<void> {
  const body = req.body as SignupInput;
  const result = await signupUser(body);

  const response: SignupResponse = { data: result };
  res.status(201).json(response);
}

export async function login(req: Request, res: Response): Promise<void> {
  const body = req.body as LoginInput;
  const result = await loginUser(body);

  const response: LoginResponse = { data: result };
  res.status(200).json(response);
}
