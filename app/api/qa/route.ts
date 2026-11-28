// This file is part of ReplayPatch.
// SPDX-License-Identifier: Apache-2.0

import { NextResponse } from 'next/server';
import {
  attest,
  bootstrap,
  current,
  disclose,
  replay,
  reset,
  verify,
} from '../../../lib/midnight/console-state';

export const runtime = 'nodejs';

let ready = bootstrap();

export async function GET() {
  await ready;
  return NextResponse.json(current());
}

export async function POST(req: Request) {
  await ready;
  const body = await req.json().catch(() => ({}));
  const action = String(body.action ?? '');

  try {
    switch (action) {
      case 'reset':
        return NextResponse.json(await reset());
      case 'attest':
        return NextResponse.json(
          await attest(
            String(body.recordingHash ?? ''),
            String(body.patchHash ?? ''),
            Boolean(body.ok),
            String(body.salt ?? ''),
            body.role === 'stranger' ? 'stranger' : 'credentialed',
          ),
        );
      case 'replay':
        return NextResponse.json(await replay());
      case 'verify':
        return NextResponse.json(await verify(Number(body.index ?? -1), Boolean(body.tampered)));
      case 'disclose':
        return NextResponse.json(
          await disclose(Number(body.index ?? -1), body.role === 'stranger' ? 'stranger' : 'credentialed'),
        );
      default:
        return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
    }
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 400 },
    );
  }
}
