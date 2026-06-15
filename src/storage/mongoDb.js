import { MongoClient } from 'mongodb';

export class MongoDB {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
    this.client = null;
    this.db = null;
    this.collection = null;
  }

  async connect() {
    if (!this.config.mongo.uri) {
      this.logger.warn('MongoDB URI not configured, skipping MongoDB storage');
      return false;
    }

    try {
      this.client = new MongoClient(this.config.mongo.uri);
      await this.client.connect();
      this.db = this.client.db(this.config.mongo.dbName);
      this.collection = this.db.collection(this.config.mongo.collectionName);

      // Create index for upsert
      await this.collection.createIndex({ college_name: 1 }, { unique: true });

      this.logger.info('Connected to MongoDB', {
        db: this.config.mongo.dbName,
        collection: this.config.mongo.collectionName
      });
      return true;
    } catch (error) {
      this.logger.error('Failed to connect to MongoDB', error);
      return false;
    }
  }

  async saveCollege(collegeData) {
    if (!this.collection) {
      return false;
    }

    try {
      const result = await this.collection.updateOne(
        { college_name: collegeData.college_name },
        { $set: collegeData },
        { upsert: true }
      );

      this.logger.debug('College saved to MongoDB', {
        college: collegeData.college_name,
        upserted: result.upsertedId ? true : false
      });
      return true;
    } catch (error) {
      this.logger.error('Failed to save college to MongoDB', {
        college: collegeData.college_name,
        error: error.message
      });
      return false;
    }
  }

  async isCollegeExists(collegeName) {
    if (!this.collection) {
      return false;
    }

    try {
      const found = await this.collection.findOne({ college_name: collegeName });
      return !!found;
    } catch (error) {
      this.logger.error('Error checking college existence', error);
      return false;
    }
  }

  async getStats() {
    if (!this.collection) {
      return null;
    }

    try {
      const count = await this.collection.countDocuments();
      const avgConfidence = await this.collection.aggregate([
        {
          $group: {
            _id: null,
            avgConfidence: { $avg: '$confidence_score' }
          }
        }
      ]).toArray();

      return {
        totalDocuments: count,
        averageConfidence: avgConfidence[0]?.avgConfidence || 0
      };
    } catch (error) {
      this.logger.error('Error getting MongoDB stats', error);
      return null;
    }
  }

  async close() {
    if (this.client) {
      await this.client.close();
      this.logger.info('MongoDB connection closed');
    }
  }
}
