import { Pool } from "pg";
import { canManageSmsDirectory, type UserSession } from "./users";
let pool: Pool | undefined;
function db(){const url=process.env.ADMIN_DATABASE_URL??process.env.DATABASE_URL;if(!url)throw Error("DATABASE_URL");pool??=new Pool({connectionString:url,max:2});return pool;}
export type Unit={id:string;name:string;type:string;address:string|null;neighborhood:string|null;community:string|null;phone:string|null;whatsapp:string|null;email:string|null;openingHours:string|null;services:string|null;sourceReference:string|null;publicationStatus:string;lastVerifiedAt:string|null};
export type UnitInput=Omit<Unit,"id"|"publicationStatus">;
const select=`SELECT id,name,type,address,neighborhood,community,phone,whatsapp,email,opening_hours AS "openingHours",services,source_reference AS "sourceReference",publication_status AS "publicationStatus",last_verified_at::text AS "lastVerifiedAt" FROM health_units`;
export async function listUnits(publicOnly=false){return(await db().query<Unit>(`${select}${publicOnly?" WHERE publication_status='publicada'":""} ORDER BY name`)).rows;}
export async function createUnit(x:UnitInput,a:UserSession){if(!canManageSmsDirectory(a))throw Error("forbidden");return(await db().query<{id:string}>(`INSERT INTO health_units(name,type,address,neighborhood,community,phone,whatsapp,email,opening_hours,services,source_reference,publication_status,last_verified_at,created_by_user_id)VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'rascunho',$12,$13) RETURNING id`,[x.name,x.type,x.address,x.neighborhood,x.community,x.phone,x.whatsapp,x.email,x.openingHours,x.services,x.sourceReference,x.lastVerifiedAt,a.id])).rows[0].id;}
export async function publishUnit(id:string,a:UserSession){if(!canManageSmsDirectory(a))throw Error("forbidden");await db().query("UPDATE health_units SET publication_status='publicada',approved_by_user_id=$2,updated_at=now() WHERE id=$1",[id,a.id]);}
