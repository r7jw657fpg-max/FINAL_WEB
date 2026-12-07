-- Bestehende Inhalte für das Redesign: Hotspots auf den Look-Fotos, Körperzonen und Datenblatt-Felder.
-- Läuft nach migrations/0007 und 0008. Überschreibt nichts, was im Admin schon gesetzt wurde (nur leere Felder).
-- Werte stammen aus den vorhandenen Texten; offene Angaben bleiben leer (Website zeigt TBD).

-- ===== TRCE-1 INTERVENTIONIST UNIFORM (Look-Foto: nur die Hose, flach gelegt) =====
-- Hose (Commission): Bund/Taschen
INSERT OR IGNORE INTO look_hotspots (trace_id, point_id, x, y) VALUES ('trace-1790606982814-wm0e7c', 'point-1790607016358-ixs5s6', 52, 38);
-- Curtain: Stoff für die Verlängerung des Schnitts (genaue Stelle geschätzt: unteres Bein)
INSERT OR IGNORE INTO look_hotspots (trace_id, point_id, x, y) VALUES ('trace-1790606982814-wm0e7c', 'point-1790608153033-82xreb', 44, 70);
-- Jacket, Shoes, Leather sind auf dem Foto nicht zu sehen: Platzhalter am Rand, bis es ein Gesamtfoto gibt
INSERT OR IGNORE INTO look_hotspots (trace_id, point_id, x, y) VALUES ('trace-1790606982814-wm0e7c', 'point-1792399597492-46q2e4', 18, 16);
INSERT OR IGNORE INTO look_hotspots (trace_id, point_id, x, y) VALUES ('trace-1790606982814-wm0e7c', 'point-1792399970605-nafi77', 80, 90);
INSERT OR IGNORE INTO look_hotspots (trace_id, point_id, x, y) VALUES ('trace-1790606982814-wm0e7c', 'point-1792400228296-3zeffc', 84, 52);

UPDATE points SET zone = 'legs' WHERE id IN ('point-1790607016358-ixs5s6', 'point-1790608153033-82xreb') AND zone = '';
UPDATE points SET zone = 'torso' WHERE id = 'point-1792399597492-46q2e4' AND zone = '';
UPDATE points SET zone = 'feet' WHERE id = 'point-1792399970605-nafi77' AND zone = '';
UPDATE points SET zone = 'accessory' WHERE id = 'point-1792400228296-3zeffc' AND zone = '';

UPDATE points SET status = 'Finished' WHERE id = 'point-1790607016358-ixs5s6' AND status = '';
UPDATE points SET material = 'Curtain fabric', status = 'Found' WHERE id = 'point-1790608153033-82xreb' AND material = '' AND status = '';
UPDATE points SET status = 'Found' WHERE id = 'point-1792399597492-46q2e4' AND status = '';
UPDATE points SET condition = 'Soles coming off', status = 'Found' WHERE id = 'point-1792399970605-nafi77' AND condition = '' AND status = '';
UPDATE points SET material = 'Painted leather', status = 'Found' WHERE id = 'point-1792400228296-3zeffc' AND material = '' AND status = '';

-- ===== TRCE-2 THE MODERN SHEPPARD (Look-Foto: ganze Figur) =====
-- Jeans (Commission): Bein
INSERT OR IGNORE INTO look_hotspots (trace_id, point_id, x, y) VALUES ('trace-1791372575161-43bjzs', 'point-1791372891990-3597nk', 47, 64);
-- Blue sweater: Vorlage für den Sheppard-Pullover
INSERT OR IGNORE INTO look_hotspots (trace_id, point_id, x, y) VALUES ('trace-1791372575161-43bjzs', 'point-1791373513494-mbo6ib', 50, 36);
-- Wool military blanket: Poncho-Mantel (linke Bahn mit rotem Streifen)
INSERT OR IGNORE INTO look_hotspots (trace_id, point_id, x, y) VALUES ('trace-1791372575161-43bjzs', 'point-1792398113221-bypzlm', 36, 45);
-- Soccer sweater: Verwendung nicht beschrieben, geschätzt Mütze
INSERT OR IGNORE INTO look_hotspots (trace_id, point_id, x, y) VALUES ('trace-1791372575161-43bjzs', 'point-1792398553862-nhwpac', 51, 14);

UPDATE points SET zone = 'legs' WHERE id = 'point-1791372891990-3597nk' AND zone = '';
UPDATE points SET zone = 'torso' WHERE id IN ('point-1791373513494-mbo6ib', 'point-1792398113221-bypzlm') AND zone = '';
UPDATE points SET zone = 'head' WHERE id = 'point-1792398553862-nhwpac' AND zone = '';

UPDATE points SET material = 'Denim (two Vivienne Westwood jeans)', condition = 'Worn and torn, combined into one pair', status = 'Finished'
  WHERE id = 'point-1791372891990-3597nk' AND material = '' AND condition = '' AND status = '';
UPDATE points SET status = 'Found' WHERE id = 'point-1791373513494-mbo6ib' AND status = '';
UPDATE points SET material = 'Wool (Swiss army blanket)', status = 'Found' WHERE id = 'point-1792398113221-bypzlm' AND material = '' AND status = '';
UPDATE points SET status = 'Found' WHERE id = 'point-1792398553862-nhwpac' AND status = '';
