package handlers

import (
	"freelancer-backend/config"
	"freelancer-backend/models"
	"freelancer-backend/services"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type Handler struct {
	db      *gorm.DB
	cfg     *config.Config
	ipfsSvc *services.IPFSService
}

func NewHandler(db *gorm.DB, cfg *config.Config, ipfsSvc *services.IPFSService) *Handler {
	return &Handler{db: db, cfg: cfg, ipfsSvc: ipfsSvc}
}

// GET /api/tasks
func (h *Handler) GetTasks(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(c.DefaultQuery("pageSize", "20"))
	stateStr := c.Query("state")
	keyword := c.Query("keyword")

	if page < 1 {
		page = 1
	}
	if pageSize < 1 || pageSize > 100 {
		pageSize = 20
	}

	query := h.db.Model(&models.Task{})

	if stateStr != "" {
		if state, err := strconv.Atoi(stateStr); err == nil {
			query = query.Where("state = ?", state)
		}
	}

	if keyword != "" {
		query = query.Where("title LIKE ?", "%"+keyword+"%")
	}

	var total int64
	query.Count(&total)

	var tasks []models.Task
	offset := (page - 1) * pageSize
	query.Order("id DESC").Offset(offset).Limit(pageSize).Find(&tasks)

	c.JSON(http.StatusOK, gin.H{
		"tasks":    tasks,
		"total":    total,
		"page":     page,
		"pageSize": pageSize,
	})
}

// GET /api/tasks/:id
func (h *Handler) GetTask(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid task ID"})
		return
	}

	var task models.Task
	if err := h.db.First(&task, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Task not found"})
		return
	}

	var events []models.TaskEvent
	h.db.Where("task_id = ?", id).Order("block_number DESC").Limit(50).Find(&events)

	c.JSON(http.StatusOK, gin.H{
		"task":   task,
		"events": events,
	})
}

// GET /api/tasks/:id/events
func (h *Handler) GetTaskEvents(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid task ID"})
		return
	}

	var events []models.TaskEvent
	h.db.Where("task_id = ?", id).Order("block_number DESC").Limit(100).Find(&events)

	c.JSON(http.StatusOK, gin.H{"events": events})
}

// GET /api/users/:address/tasks
func (h *Handler) GetUserTasks(c *gin.Context) {
	address := strings.ToLower(c.Param("address"))
	if address == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Address required"})
		return
	}

	var tasks []models.Task
	h.db.Where("LOWER(creator) = ? OR LOWER(freelancer) = ?", address, address).
		Order("id DESC").Limit(200).Find(&tasks)

	c.JSON(http.StatusOK, gin.H{"tasks": tasks})
}

// POST /api/upload
func (h *Handler) UploadFile(c *gin.Context) {
	file, header, err := c.Request.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "请选择文件"})
		return
	}
	defer file.Close()

	cid, err := h.ipfsSvc.UploadFile(file, header)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"cid": cid,
		"url": h.ipfsSvc.IPFSURL(cid),
	})
}

// GET /api/stats
func (h *Handler) GetStats(c *gin.Context) {
	var totalTasks int64
	var totalReward int64

	h.db.Model(&models.Task{}).Count(&totalTasks)

	// Sum all rewards as raw numbers (approximate)
	var tasks []models.Task
	h.db.Select("reward").Find(&tasks)

	for _, t := range tasks {
		r, err := strconv.ParseInt(t.Reward, 10, 64)
		if err == nil {
			totalReward += r
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"totalTasks":  totalTasks,
		"totalReward": totalReward,
	})
}
