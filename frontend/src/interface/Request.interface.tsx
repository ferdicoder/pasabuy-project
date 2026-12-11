interface RequestResponse{
  request_id: string; 
  title: string;
  estimated_price: number;
  weight_kg: number;
  buyer_id: string;
  origin?: string;
  description?: string;
  createdAt: Date;
  buyerUsername: string;
  status: string
  imageUrl?: string;
  delivery_location: string; 
} 

type CreateRequestPayload = Pick<RequestResponse, 'title' | 'estimated_price' | 'weight_kg' | 'origin' | 'delivery_location' | 'description' | 'imageUrl' > 

export type{
  RequestResponse,
  CreateRequestPayload,
}