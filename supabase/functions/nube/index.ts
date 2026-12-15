// Supabase Edge Function. Se publica con: supabase functions deploy nube --no-verify-jwt
// La sesión se comprueba aquí dentro porque los vídeos se piden con el token en la dirección (`?t=`): un <video> no puede mandar cabeceras.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { handle } from './core.ts'

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false } })
Deno.serve(req => handle(req, async token => !!(await sb.auth.getUser(token)).data.user))
