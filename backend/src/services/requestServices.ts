import { sql } from "../config/query.js";
import type { ReqList, UpdateReqList } from "../interface/reqList.interface.js";

async function createReqList(requestData: ReqList) {
  const query = `
    INSERT INTO requests(
      buyer_id, 
      title, 
      description, 
      estimated_price, 
      weight_kg,
      origin,
      delivery_location,
      image_url
    ) 
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING *
  `
  const val = [
    requestData.buyer_id,
    requestData.title,
    requestData.description,
    requestData.estimated_price,
    requestData.weight_kg,
    requestData.origin,
    requestData.delivery_location,
    requestData.imageUrl,
  ];

  const newRequest = await sql(query, val);
  if(newRequest.rowCount === 0) throw Error('creation failed'); 
  
  return newRequest.rows[0]; 
}

async function readOneReqList(reqId: string){
  const query = `
    SELECT * 
    FROM requests 
    WHERE request_id = $1; 
  `
  const val = [reqId]; 
  
  const reqList = await sql(query, val); 
  if(reqList.rowCount === 0) throw new Error('not found'); 
  
  return reqList.rows[0]; 
}


// to be chaged for pagination, filtering, and sorting
async function readReqList(){
  const query = `
    SELECT 
      r.request_id,
      r.buyer_id, 
      r.title, 
      r.description, 
      r.estimated_price::float AS "estimated_price", 
      r.weight_kg,
      r.origin,
      r.delivery_location, 
      r.image_url AS "imageUrl",
      r.status,
      r.created_at AS "createdAt",
      u.name AS "buyerUsername"
    FROM requests r 
    JOIN "user" u ON r.buyer_id = u.id
  `
  
  const reqList = await sql(query); 
  
  return reqList.rows; 
}

async function updateReqList(reqId: string, requestData: UpdateReqList) {
  await readOneReqList(reqId);

  // use coalesce fn to prevent nullish value
  const query = `
    UPDATE requests
    SET
      title = COALESCE($2, title),
      description = COALESCE($3, description),
      estimated_price = COALESCE($4, estimated_price),
      origin = COALESCE($5, origin),
      delivery_location = COALESCE($6, delivery_location),
      image_url = COALESCE($7, image_url),
      weight_kg = COALESCE($8, weight_kg)
    WHERE request_id = $1
    RETURNING *
  `;
  const val = [
    reqId,
    requestData.title,
    requestData.description,
    requestData.estimated_price,
    requestData.origin,
    requestData.delivery_location,
    requestData.imageUrl,
    requestData.weight_kg,
  ];

  const updatedReq = await sql(query, val);
  if(updatedReq.rowCount === 0) throw new Error('update failed');

  return updatedReq.rows[0];
}

async function deleteReqList(reqId: string){
  await readOneReqList(reqId);
  
  const query = `
    DELETE FROM requests
    WHERE request_id = $1
    RETURNING *
  `;
  const val = [reqId];

  const deletedReq = await sql(query, val);
  if(deletedReq.rowCount === 0) throw new Error('delete failed');

  return deletedReq.rows[0];
}

async function queryMyRequest(userId: string){
  const query = `
    SELECT
      r.request_id,
      r.buyer_id,
      r.title,
      r.description,
      r.estimated_price::float AS "estimated_price",
      r.weight_kg,
      r.origin,
      r.delivery_location,
      r.image_url AS "imageUrl",
      r.status,
      r.created_at AS "createdAt",
      u.name AS "buyerUsername"
    FROM requests r
    JOIN "user" u ON r.buyer_id = u.id
    WHERE r.buyer_id = $1
  `
  const val = [userId];
  
  const myRequests = await sql(query, val);
  return myRequests.rows; 
} 

export{
  createReqList,
  readReqList,
  updateReqList,
  deleteReqList,
  readOneReqList,
  queryMyRequest
}