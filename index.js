import express from "express";
import cors from "cors";
import "dotenv/config";
import { MongoClient, ObjectId, ServerApiVersion } from "mongodb";
import admin from 'firebase-admin'
import fs from 'fs'
const serviceAccount = JSON.parse(
  Buffer.from(process.env.FIREBASE_CREDENTIALS_BASE64, 'base64').toString('utf8')
);
 
const app = express();
const port = process.env.PORT || 3000;
 admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

app.use(cors(
 {
  origin:['http://localhost:5173','https://tourmanagementsystem-3651f.web.app','https://tourmanagementsystem-3651f.firebaseapp.com','http://localhost:5174'],
  credentials:true
 }
))
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASSWORD}@cluster0.0wvxfgw.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;
// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

const verifyToken=async(req,res,next)=>{
   const authHeader=req.headers.authorization
  const email=req.query?.email
   
    if (!authHeader  || !authHeader.startsWith("Bearer ") ){
      return res.status(401).send({massage:'unauthorize excess'})
    }
    const token=authHeader.split(" ")[1]
    
    try{
      const decodeUser=await admin.auth().verifyIdToken(token)
      
      req.user=decodeUser
     
      next()
    }
    catch (error){
      console.log('token verification fail',error);
      res.status(401).send({massage:"invalid token"})
      
    }
    
   
}
 const verifyByEmail=(req,res,next)=>{
  const queryEmail=req.query?.email
  const userEmail=req.user?.email

  if (queryEmail){
   
    if (queryEmail !==userEmail){
      return res.status(403).send({massage:"forbidden"})
    }
   
  } 
next()
  
  
  
 }

async function run() {
  try {
    
    const tourCollection = client
      .db("Tourmanagment")
      .collection("tourPackages Collection");
      const bookingCollection=client.db('Tourmanagment').collection("bookings collection ")
     const userCollection = client.db("Tourmanagment").collection("users")
     app.post("/users", async (req, res) => {
      const user = req.body;
      const query = { email: user.email };
      const existingUser = await userCollection.findOne(query);

      if (existingUser) {
        return res.status(200).send({ message: "User already exists", user: existingUser });
      }

      const result = await userCollection.insertOne(user);
      res.status(201).send(result);
    });

    // 2. GET /users - Get all users
    app.get("/users", async (req, res) => {
      const users = await userCollection.find().toArray();
      res.send(users);
    });

    // 3. GET /users/:email - Get user by email
    app.get("/users/:email", async (req, res) => {
      const email = req.params.email;
      const user = await userCollection.findOne({ email: email });

      if (!user) {
        return res.status(404).send({ message: "User not found" });
      }

      res.send(user);
    });
      
    app.post("/addtourpackage",verifyToken,async(req,res)=>{
         
    const result=await tourCollection.insertOne(req.body)
    res.send(result)
    })
app.get("/alltourpackage", async (req, res) => {
  try {
    const email = req.query.email;
    const search = req.query.location;
    const feature = req.query.feature; // "true" or undefined
    const sort = req.query.sort; // "asc" or "desc"

    const filter = {};

    if (email) {
      filter.guideEmail = email;
    }

    if (search) {
      filter.$or = [
        { location: { $regex: search, $options: "i" } },
        
      ];
    }

    if (feature === "true") {
      filter.featured = true;
      // limit 4 for featured
      const featuredPackages = await tourCollection.find(filter).limit(4).toArray();
      return res.status(200).send(featuredPackages);
    }

    // Define sort order
    let sortOrder = {};
    if (sort === "asc") sortOrder.price = 1;
    else if (sort === "desc") sortOrder.price = -1;

    const cursor = tourCollection.find(filter);

    if (sortOrder.price) {
      cursor.sort(sortOrder);
    }

    const result = await cursor.toArray();

    return res.status(200).send(result);
  } catch (error) {
    console.error("Error fetching tour packages:", error);
    res.status(500).send({ message: "Internal server error" });
  }
});


     app.get("/private/alltourpackage",verifyToken,verifyByEmail, async(req,res)=>{
      
const email=req.query?.email




      const cursor={
        guideEmail:email
      }
      
     
    
        
      
        
      
      const result=await tourCollection.find(cursor).toArray()
      res.send(result)
    })
    
    app.get("/package/:id", async(req,res)=>{
      const result=await tourCollection.findOne({_id:new ObjectId(req.params.id)})
      
        res.send(result)
    })
      app.put("/package/:id",async(req,res)=>{
     const query={_id:new ObjectId(req.params.id)}
     
     const updateDoc={$set:req.body}
    
       const result=await tourCollection.updateOne(query,updateDoc)
       res.send(result)
    })
    app.delete("/package/:id",async(req,res)=>{

      const query={_id:new ObjectId(req.params.id)}
      
     const result=await tourCollection.deleteOne(query)
     res.send(result)
    
    })
    app.post("/package/:id",async(req,res)=>{
      const id=req.params.id
      const filter={_id:new ObjectId(id)}
      const increment={
        $inc:{
          
bookingCount:1
        }
      }
      const result=await tourCollection.updateOne(filter,increment)
      res.send(result)
    })
    app.post('/bookings',verifyToken, async(req,res)=>{
      
      
       const result=await bookingCollection.insertOne(req.body)
      res.send(result)
      
    })
   app.get("/bookings", verifyToken, verifyByEmail, async (req, res) => {
  try {
    const email = req.query.email;
    
    if (!email) {
      return res.status(400).send({ error: "Email is required" });
    }

    const query = { buyer_email: email };
    const result = await bookingCollection.find(query).toArray();

   

    res.send(result);
  } catch (error) {
    console.error("Error fetching bookings:", error);
    res.status(500).send({ error: "Internal Server Error" });
  }
});

    app.patch("/updatestatus",async(req,res)=>{
      
        const id=req.query.id
      const status=req.body.status
      const query={_id:new ObjectId(id)}
      const updatedDoc={
        $set:{
          status
        }
          
        
      }
      const result=await bookingCollection.updateOne(query,updatedDoc)
      res.send(result)
        
        
    })
    
      
   

    // Send a ping to confirm a successful connection
    // await client.db("admin").command({ ping: 1 });
    // console.log(
    //   "Pinged your deployment. You successfully connected to MongoDB!"
    // );
  } finally {
    // Ensures that the client will close when you finish/error
  }
}
run().catch(console.dir);
app.listen(port, () => {
  console.log(`server is listing on ${port}`);
});
