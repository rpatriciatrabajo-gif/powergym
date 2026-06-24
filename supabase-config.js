// ============================================================
// CONFIGURACIÓN SUPABASE — PowerGym
// ============================================================
// Importar este archivo en cada HTML antes de usarlo:
// <script src="supabase-config.js"></script>
//
// Requiere el SDK de Supabase cargado primero:
// <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
// ============================================================

const SUPABASE_URL    = 'https://ivajgfwulmshgkrydnkf.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_P5DhJp62T885wJATegAyuA_e5AuBJmw';

// Cliente global disponible en todos los archivos como: window.sb
try {
  const { createClient } = supabase;
  window.sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false
    }
  });
  console.log('✅ Supabase conectado:', SUPABASE_URL);
} catch (e) {
  console.error('❌ Error inicializando Supabase:', e);
  window.sb = null;
}

// ============================================================
// HELPERS DE AUTENTICACIÓN
// ============================================================

/** Login alumno — usa DNI como email y password */
async function loginAlumnoSupabase(dni) {
  const { data, error } = await window.sb.auth.signInWithPassword({
    email:    `${dni}@gym.local`,
    password: dni,
  });
  if (error) return { ok: false, error: 'DNI incorrecto o alumno no registrado.' };
  return { ok: true, user: data.user, session: data.session };
}

/** Login profesor — usa DNI como email y password */
async function loginProfesorSupabase(dni) {
  const { data, error } = await window.sb.auth.signInWithPassword({
    email:    `${dni}@gym.local`,
    password: dni,
  });
  if (error) return { ok: false, error: 'DNI incorrecto o profesor no registrado.' };

  // Verificar que el rol sea 'profesor'
  const { data: perfil } = await window.sb
    .from('perfiles')
    .select('rol, nombre, apellido')
    .eq('id', data.user.id)
    .single();

  if (!perfil || perfil.rol !== 'profesor') {
    await window.sb.auth.signOut();
    return { ok: false, error: 'El DNI no corresponde a un profesor.' };
  }
  return { ok: true, user: data.user, perfil };
}

/** Login admin — usa DNI como email y password */
async function loginAdminSupabase(usuario, password) {
  const { data, error } = await window.sb.auth.signInWithPassword({
    email:    `${usuario}@gym.local`,
    password: password,
  });
  if (error) return { ok: false, error: 'Credenciales incorrectas.' };

  const { data: perfil } = await window.sb
    .from('perfiles')
    .select('rol')
    .eq('id', data.user.id)
    .single();

  if (!perfil || perfil.rol !== 'admin') {
    await window.sb.auth.signOut();
    return { ok: false, error: 'No tenés permisos de administrador.' };
  }
  return { ok: true, user: data.user };
}

/** Cerrar sesión */
async function logout() {
  await window.sb.auth.signOut();
  window.location.href = 'landing.html';
}

/** Obtener sesión y perfil actuales */
async function getSesionActual() {
  const { data: { session } } = await window.sb.auth.getSession();
  if (!session) return null;

  const { data: perfil } = await window.sb
    .from('perfiles')
    .select('*')
    .eq('id', session.user.id)
    .single();

  return { session, perfil };
}

/** Redirigir si no hay sesión activa (usar al inicio de cada portal) */
async function requerirAuth(rolEsperado = null) {
  const sesion = await getSesionActual();
  if (!sesion) {
    window.location.href = 'landing.html';
    return null;
  }
  if (rolEsperado && sesion.perfil?.rol !== rolEsperado) {
    window.location.href = 'landing.html';
    return null;
  }
  return sesion;
}

// ============================================================
// HELPERS DE DATOS
// ============================================================

/** Obtener rutina del alumno según su fase (llama a la función SQL) */
async function getRutinaAlumno(alumnoId) {
  const { data, error } = await window.sb.rpc('get_rutina_alumno', {
    p_alumno_id: alumnoId
  });
  if (error) { console.error('getRutinaAlumno:', error); return []; }
  return data ?? [];
}

/** Reservar clase (llama a la función SQL atómica) */
async function reservarClase(alumnoId, claseId, fecha) {
  const { data, error } = await window.sb.rpc('reservar_clase', {
    p_alumno_id: alumnoId,
    p_clase_id:  claseId,
    p_fecha:     fecha   // 'YYYY-MM-DD'
  });
  if (error) return { ok: false, error: error.message };
  return data;  // { ok, reserva_id?, mensaje?, error? }
}

/** Reporte financiero mensual */
async function getReporteMensual(mes, anio) {
  const { data, error } = await window.sb.rpc('get_reporte_mensual', {
    p_mes: mes, p_anio: anio
  });
  if (error) { console.error('getReporteMensual:', error); return null; }
  return data;
}

/** Subir comprobante de pago a Storage */
async function subirComprobante(alumnoId, pagoId, archivo) {
  const ext      = archivo.name.split('.').pop();
  const ruta     = `${alumnoId}/${pagoId}.${ext}`;
  const { error } = await window.sb.storage
    .from('comprobantes_pagos')
    .upload(ruta, archivo, { upsert: true });
  if (error) return { ok: false, error: error.message };

  const { data: urlData } = window.sb.storage
    .from('comprobantes_pagos')
    .getPublicUrl(ruta);

  // Actualizar el registro de pago con la URL
  await window.sb.from('pagos')
    .update({ comprobante_url: urlData.publicUrl })
    .eq('id', pagoId);

  return { ok: true, url: urlData.publicUrl };
}

/** Verificar acceso por DNI (para panel admin) */
async function verificarAccesoDNI(dni) {
  const { data, error } = await window.sb
    .from('v_estado_cuotas')
    .select('alumno_id, nombre, apellido, cuota_al_dia, estado')
    .eq('dni', dni)
    .single();
  if (error || !data) return { encontrado: false };
  return { encontrado: true, ...data };
}
