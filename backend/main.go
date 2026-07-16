package main

import (
	"freelancer-backend/config"
	"freelancer-backend/handlers"
	"freelancer-backend/models"
	"freelancer-backend/services"
	"log"
	"os"
	"path/filepath"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
)

func main() {
	cfg := config.Load()

	if err := os.MkdirAll(filepath.Dir(cfg.DBPath), 0755); err != nil {
		log.Fatalf("Failed to create data directory: %v", err)
	}

	db, err := gorm.Open(sqlite.Open(cfg.DBPath), &gorm.Config{})
	if err != nil {
		log.Fatalf("Failed to connect database: %v", err)
	}

	if err := db.AutoMigrate(&models.Task{}, &models.TaskEvent{}, &models.User{}); err != nil {
		log.Fatalf("Failed to migrate database: %v", err)
	}

	// ----- start event sync service (non-blocking) -----
	syncSvc := services.NewSyncService(db, cfg)
	go syncSvc.Start()

	// ----- start periodic full sync backup (every 10 minutes) -----
	go services.StartFullSyncDaemon(db, cfg)

	// ----- init services -----
	ipfsSvc := services.NewIPFSService(cfg)

	// ----- init handlers -----
	h := handlers.NewHandler(db, cfg, ipfsSvc)

	// ----- setup router -----
	r := gin.Default()
	r.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"http://localhost:5173", "http://127.0.0.1:5173"},
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Accept"},
		AllowCredentials: true,
	}))

	api := r.Group("/api")
	{
		api.GET("/tasks", h.GetTasks)
		api.GET("/tasks/:id", h.GetTask)
		api.GET("/tasks/:id/events", h.GetTaskEvents)
		api.GET("/users/:address/tasks", h.GetUserTasks)
		api.POST("/upload", h.UploadFile)
		api.GET("/stats", h.GetStats)
	}

	log.Printf("Server starting on :%s", cfg.Port)
	if err := r.Run(":" + cfg.Port); err != nil {
		log.Fatalf("Failed to start server: %v", err)
	}
}
