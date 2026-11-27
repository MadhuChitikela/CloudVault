from sqlalchemy import Column, Integer, BigInteger, DateTime, ForeignKey, func
from sqlalchemy.orm import relationship
from app.core.database import Base


class StorageUsage(Base):
    __tablename__ = "storage_usage"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    used_bytes = Column(BigInteger, default=0, nullable=False)
    total_files = Column(Integer, default=0, nullable=False)
    total_folders = Column(Integer, default=0, nullable=False)
    quota_bytes = Column(BigInteger, default=524288000, nullable=False)  # 500 MB default
    last_calculated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    # Relationships
    user = relationship("User", back_populates="storage_record")
