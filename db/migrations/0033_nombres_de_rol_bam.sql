-- BAM NEXUS (2026-12-05): los dos roles heredados que aún se mostraban con nombres de campaña
-- («Líder» y «Brigadista») pasan a nombres de trabajo de BAM. Solo cambia el nombre visible
-- (`roles.name`); la clave, los permisos y quién tiene el rol no se tocan.
--
-- Solo si conserva el nombre de fábrica: si alguien ya lo había renombrado a mano, se respeta.
UPDATE roles SET name = 'Líder de equipo' WHERE key = 'territorial_coordinator' AND name = 'Líder';
UPDATE roles SET name = 'Colaborador' WHERE key = 'visit_responsible' AND name = 'Brigadista';
