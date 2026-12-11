import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Client Supabase du site, quel que soit le schéma. Sans paramètres, `SupabaseClient` sous-entend
 * le schéma `public` ; or le site vit dans le schéma `spice` de la base Nuvio (voir `config.ts`).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ClientSupabase = SupabaseClient<any, any, any>;
