import Lead from '../models/Lead.js';
import { successResponse, paginatedResponse, errorResponse } from '../utils/apiResponse.js';

/**
 * @desc    Get all leads with pagination, filtering, and sorting
 * @route   GET /api/leads
 * @access  Private
 * 
 * Inputs:  Query params for filtering (status, search, source, dateFrom, dateTo), pagination (page, limit), and sorting
 * Outputs: Paginated list of leads isolated to the logged-in user
 * Effects: Queries MongoDB, does not modify data
 */
export const getLeads = async (req, res, next) => {
  try {
    const { 
      status, 
      search, 
      source,
      dateFrom,
      dateTo,
      page = 1, 
      limit = 20, 
      sortBy = 'createdAt', 
      sortOrder = 'desc' 
    } = req.query;

    // Build filter: Always enforce owner isolation so users only see their own leads
    const filter = { owner: req.user._id };

    if (status && status !== 'All') {
      filter.status = status;
    }

    if (source && source !== 'All') {
      filter.source = source;
    }

    if (dateFrom || dateTo) {
      filter.createdAt = {};
      if (dateFrom) filter.createdAt.$gte = new Date(dateFrom);
      if (dateTo) filter.createdAt.$lte = new Date(dateTo);
    }

    if (search) {
      // Case-insensitive regex search across name, company, and email
      const regex = { $regex: search, $options: 'i' };
      filter.$or = [
        { name: regex },
        { company: regex },
        { email: regex }
      ];
    }

    // Configure sorting
    const sortOption = {};
    sortOption[sortBy] = sortOrder === 'asc' ? 1 : -1;

    // Execute queries in parallel for efficiency
    const [leads, total] = await Promise.all([
      Lead.find(filter)
        .sort(sortOption)
        .skip((Number(page) - 1) * Number(limit))
        .limit(Number(limit)),
      Lead.countDocuments(filter)
    ]);

    if (process.env.NODE_ENV === 'development') {
      console.log(`Fetched ${leads.length} leads for user ${req.user._id}`);
    }

    const totalPages = Math.ceil(total / Number(limit));

    // Custom response mapping to match expected pagination object
    return res.status(200).json({
      success: true,
      data: leads,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        pages: totalPages,
        hasNext: Number(page) < totalPages,
        hasPrev: Number(page) > 1
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Quick search for leads autocomplete
 * @route   GET /api/leads/search
 * @access  Private
 * 
 * Inputs:  Query param q for search term, limit for max results
 * Outputs: Minimal list of leads matching the query
 * Effects: Queries MongoDB
 */
export const searchLeads = async (req, res, next) => {
  try {
    const { q, limit = 5 } = req.query;
    if (!q) {
      return successResponse(res, [], 'Search query is required');
    }

    const regex = { $regex: q, $options: 'i' };
    const leads = await Lead.find({
      owner: req.user._id,
      $or: [{ name: regex }, { company: regex }, { email: regex }]
    })
      .select('_id name company email status')
      .limit(Number(limit))
      .sort({ createdAt: -1 });

    return successResponse(res, leads, 'Search completed');
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new lead
 * @route   POST /api/leads
 * @access  Private
 * 
 * Inputs:  Req body containing lead details (name, company, email, etc.)
 * Outputs: The newly created lead document
 * Effects: Inserts a new document into MongoDB with owner = req.user._id
 */
export const createLead = async (req, res, next) => {
  try {
    // Destructure to ignore any malicious injection of system fields
    const { name, company, email, phone, status, source, notes, value } = req.body;
    
    // Create new Lead and enforce owner isolation
    const newLead = await Lead.create({ 
      name, 
      company, 
      email, 
      phone, 
      status, 
      source, 
      notes, 
      value,
      owner: req.user._id 
    });

    if (process.env.NODE_ENV === 'development') {
      console.log(`Created new lead ${newLead._id} for user ${req.user._id}`);
    }

    return successResponse(res, newLead, 'Lead created successfully', 201);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get a specific lead by ID
 * @route   GET /api/leads/:id
 * @access  Private
 * 
 * Inputs:  Lead ID in URL params
 * Outputs: A single lead document if found and owned by user
 * Effects: Queries MongoDB by ID and owner
 */
export const getLeadById = async (req, res, next) => {
  try {
    // Find by ID and ensure it belongs to the logged-in user
    const lead = await Lead.findOne({ _id: req.params.id, owner: req.user._id });

    if (!lead) {
      return errorResponse(res, 'Lead not found', 404);
    }

    if (process.env.NODE_ENV === 'development') {
      console.log(`Fetched lead ${lead._id} for user ${req.user._id}`);
    }

    return successResponse(res, lead, 'Lead fetched successfully');
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a lead completely
 * @route   PUT /api/leads/:id
 * @access  Private
 * 
 * Inputs:  Lead ID in params, new lead data in body
 * Outputs: The updated lead document
 * Effects: Replaces lead details, runs model validators
 */
export const updateLead = async (req, res, next) => {
  try {
    // Exclude owner from updateData to prevent reassignment
    const { owner, ...updateData } = req.body;

    const lead = await Lead.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      updateData,
      { new: true, runValidators: true } // Returns the modified document and checks schema constraints
    );

    if (!lead) {
      return errorResponse(res, 'Lead not found', 404);
    }

    if (process.env.NODE_ENV === 'development') {
      console.log(`Updated lead ${lead._id} for user ${req.user._id}`);
    }

    return successResponse(res, lead, 'Lead updated successfully');
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update only the status of a specific lead
 * @route   PATCH /api/leads/:id/status
 * @access  Private
 * 
 * Inputs:  Lead ID in params, new status in body
 * Outputs: The updated lead document
 * Effects: Partially updates a single field in MongoDB
 */
export const updateLeadStatus = async (req, res, next) => {
  try {
    const { status } = req.body;

    const lead = await Lead.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      { status },
      { new: true, runValidators: true } // Validates the status against schema enums
    );

    if (!lead) {
      return errorResponse(res, 'Lead not found', 404);
    }

    if (process.env.NODE_ENV === 'development') {
      console.log(`Updated lead status to ${status} for lead ${lead._id}`);
    }

    return successResponse(res, lead, 'Lead status updated successfully');
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a lead
 * @route   DELETE /api/leads/:id
 * @access  Private
 * 
 * Inputs:  Lead ID in params
 * Outputs: Success confirmation message
 * Effects: Removes the document from MongoDB
 */
export const deleteLead = async (req, res, next) => {
  try {
    const lead = await Lead.findOneAndDelete({ _id: req.params.id, owner: req.user._id });

    if (!lead) {
      return errorResponse(res, 'Lead not found', 404);
    }

    if (process.env.NODE_ENV === 'development') {
      console.log(`Deleted lead ${req.params.id} for user ${req.user._id}`);
    }

    // 200 OK because we're returning a JSON message. (204 No Content would omit the body)
    return res.status(200).json({ success: true, message: 'Lead deleted successfully' });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get dashboard overview statistics
 * @route   GET /api/leads/stats
 * @access  Private
 * 
 * Inputs:  req.user._id
 * Outputs: Aggregated counts (totalLeads, statusBreakdown, conversionRate, sourceBreakdown, thisMonthLeads, lastMonthLeads, growthRate)
 * Effects: Runs aggregation pipeline in MongoDB
 */
export const getLeadStats = async (req, res, next) => {
  try {
    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

    const stats = await Lead.aggregate([
      { $match: { owner: req.user._id } },
      {
        $facet: {
          totalAndStatus: [
            {
              $group: {
                _id: '$status',
                count: { $sum: 1 }
              }
            }
          ],
          sourceBreakdown: [
            {
              $group: {
                _id: '$source',
                count: { $sum: 1 }
              }
            }
          ],
          thisMonthLeads: [
            {
              $match: {
                createdAt: { $gte: currentMonthStart }
              }
            },
            { $count: 'count' }
          ],
          lastMonthLeads: [
            {
              $match: {
                createdAt: { $gte: lastMonthStart, $lte: lastMonthEnd }
              }
            },
            { $count: 'count' }
          ]
        }
      }
    ]);

    const result = stats[0];

    // Calculate Status Breakdown and Totals
    let totalLeads = 0;
    let wonLeads = 0;
    const statusBreakdown = {};

    result.totalAndStatus.forEach(stat => {
      totalLeads += stat.count;
      statusBreakdown[stat._id] = stat.count;
      if (stat._id === 'Won') wonLeads = stat.count;
    });

    // Calculate Source Breakdown
    const sourceBreakdown = {};
    result.sourceBreakdown.forEach(stat => {
      sourceBreakdown[stat._id || 'Unknown'] = stat.count;
    });

    // Monthly Growth
    const thisMonthLeads = result.thisMonthLeads[0]?.count || 0;
    const lastMonthLeads = result.lastMonthLeads[0]?.count || 0;
    
    let growthRate = 0;
    if (lastMonthLeads > 0) {
      growthRate = ((thisMonthLeads - lastMonthLeads) / lastMonthLeads) * 100;
    } else if (thisMonthLeads > 0) {
      growthRate = 100; // If last month was 0 but we have leads this month
    }

    const conversionRate = totalLeads === 0 ? 0 : Number(((wonLeads / totalLeads) * 100).toFixed(1));

    const finalResult = {
      totalLeads,
      statusBreakdown,
      conversionRate,
      sourceBreakdown,
      thisMonthLeads,
      lastMonthLeads,
      growthRate: Number(growthRate.toFixed(1))
    };

    if (process.env.NODE_ENV === 'development') {
      console.log(`Fetched lead stats for user ${req.user._id}`);
    }

    return successResponse(res, finalResult, 'Stats fetched successfully');
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get monthly lead generation statistics for charts
 * @route   GET /api/leads/monthly-stats
 * @access  Private
 * 
 * Inputs:  req.user._id
 * Outputs: Array of objects mapped to the last 6 months including zeroes
 * Effects: Runs time-series aggregation pipeline in MongoDB
 */
export const getMonthlyStats = async (req, res, next) => {
  try {
    // Generate the last 6 months (including current month) to ensure zero-filling
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const now = new Date();
    
    // Create baseline for exactly 6 months back, starting from the 1st of that month
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    
    const stats = await Lead.aggregate([
      {
        $match: {
          owner: req.user._id,
          createdAt: { $gte: sixMonthsAgo }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' }
          },
          total: { $sum: 1 },
          won: { $sum: { $cond: [{ $eq: ['$status', 'Won'] }, 1, 0] } },
          lost: { $sum: { $cond: [{ $eq: ['$status', 'Lost'] }, 1, 0] } }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    // Convert db stats to a map for easy lookup
    const statsMap = {};
    stats.forEach(stat => {
      const key = `${stat._id.year}-${stat._id.month}`;
      statsMap[key] = stat;
    });

    // Zero-fill the last 6 months
    const formattedStats = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = d.getFullYear();
      const monthIndex = d.getMonth();
      const monthNum = monthIndex + 1; // 1-indexed for matching DB
      
      const key = `${year}-${monthNum}`;
      const dbStat = statsMap[key] || { total: 0, won: 0, lost: 0 };
      
      const conversionRate = dbStat.total === 0 ? 0 : Number(((dbStat.won / dbStat.total) * 100).toFixed(1));

      formattedStats.push({
        month: `${monthNames[monthIndex]} ${year}`,
        total: dbStat.total,
        won: dbStat.won,
        lost: dbStat.lost,
        conversionRate
      });
    }

    if (process.env.NODE_ENV === 'development') {
      console.log(`Fetched monthly stats for user ${req.user._id}`);
    }

    return successResponse(res, formattedStats, 'Monthly stats fetched successfully');
  } catch (error) {
    next(error);
  }
};
