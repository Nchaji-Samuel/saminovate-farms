
// Import Mongoose to connect to the existing MongoDB database.
import mongoose from "mongoose";

// Define the three supported mobile networks and their default settings.
const networks = [
  {
    _id: "mtn",
    displayName: "MTN",
    enabled: true,
    logoUrl: "",
  },
  {
    _id: "telecel",
    displayName: "Telecel",
    enabled: true,
    logoUrl: "",
  },
  {
    _id: "airteltigo",
    displayName: "AirtelTigo",
    enabled: true,
    logoUrl: "",
  },
];

// Run the initialization process.
async function seedNetworks() {
  // Read the MongoDB connection string from the environment.
  const uri = process.env.MONGODB_URI;

  // Stop immediately if the connection string is missing.
  if (!uri) {
    throw new Error("MONGODB_URI is not configured.");
  }

  try {
    // Connect to the same MongoDB database used by the application.
    await mongoose.connect(uri, {
      bufferCommands: false,
      serverSelectionTimeoutMS: 10000,
    });

    console.log("Connected to MongoDB.");

    // Access the NetworkSetting collection directly.
    // Mongoose uses "networksettings" for the NetworkSetting model.
    const collection = mongoose.connection.collection("networksettings");

    // Process each network separately.
    for (const network of networks) {
      // Insert the network only if its _id does not already exist.
      // Existing network settings are deliberately left unchanged.
      const result = await collection.updateOne(
        { _id: network._id },
        {
          $setOnInsert: {
            ...network,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        },
        { upsert: true }
      );

      // Report whether this network was newly created or already existed.
      if (result.upsertedCount > 0) {
        console.log(`Created network: ${network.displayName}`);
      } else {
        console.log(`Already exists; preserved settings: ${network.displayName}`);
      }
    }

    console.log("Network initialization completed.");
  } finally {
    // Always close the database connection after the operation.
    await mongoose.disconnect();
  }
}

// Execute the script and report any errors.
seedNetworks().catch((error) => {
  console.error("Network initialization failed:", error.message);
  process.exitCode = 1;
});
