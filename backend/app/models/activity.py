from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, func
from sqlalchemy.orm import relationship
from app.core.database import Base


class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    action = Column(String(50), nullable=False, index=True)
    # actions: LOGIN, UPLOAD, DOWNLOAD, DELETE, RESTORE, PERMANENT_DELETE, RENAME, MOVE, SHARE_LINK, REVOKE_SHARE, SHARE_USER, CREATE_FOLDER
    resource_type = Column(String(50), nullable=False)  # "file", "folder", "share", "auth"
    resource_id = Column(Integer, nullable=True)
    details = Column(String(500), nullable=True)
    ip_address = Column(String(50), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False, index=True)

    # Relationships
    user = relationship("User", back_populates="activities")
